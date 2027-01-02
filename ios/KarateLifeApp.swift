import SwiftUI
import Photos
import WebKit
import UniformTypeIdentifiers
import CryptoKit

@main struct KarateLifeApp: App {
    var body: some Scene { WindowGroup { Screen() } }
}

struct Screen: View {
    @StateObject private var bridge = PhotosBridge()
    @Environment(\.scenePhase) private var phase
    @State private var confirm = false
    var body: some View {
        VStack(spacing: 4) {
            HStack {
                Text(bridge.message).font(.caption).lineLimit(3)
                Spacer()
                Button(bridge.enabled ? "Désactiver" : "Lier Photos") {
                    if bridge.enabled { bridge.disable() } else { confirm = true }
                }
            }.padding(.horizontal)
            WebView(web: bridge.web)
        }
        .alert("Lier Entraînement au profil affiché ?", isPresented: $confirm) {
            Button("Autoriser") { bridge.enable() }
            Button("Annuler", role: .cancel) {}
        } message: {
            Text("Les vidéos actuelles et futures de cet album seront copiées dans Karaté Life. Si la synchronisation est active, les fichiers compatibles seront envoyés dans ton espace Supabase. Vérifie le profil avant de continuer.")
        }
        .onChange(of: phase) { _, next in if next == .active { bridge.refresh() } }
    }
}
struct WebView: UIViewRepresentable {
    let web: WKWebView
    func makeUIView(context: Context) -> WKWebView { web }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

@MainActor final class PhotosBridge: NSObject, ObservableObject, WKNavigationDelegate, PHPhotoLibraryChangeObserver {
    let web: WKWebView = {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .audio
        return WKWebView(frame: .zero, configuration: config)
    }()
    private let site = URL(string:"https://karate-dashboard.netlify.app/")!
    @Published var message = "Album Entraînement"
    @Published var enabled = UserDefaults.standard.string(forKey:"owner") != nil
    private var running = false
    private var again = false
    private var watching = false
    private var generation = 0
    private var owner: String? { UserDefaults.standard.string(forKey:"owner") }
    override init(){
        super.init()
        web.navigationDelegate = self
        web.load(URLRequest(url:site))
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy)->Void){
        guard action.targetFrame?.isMainFrame != false else { decisionHandler(.allow); return }
        let url = action.request.url
        if url?.scheme == "https", url?.host == site.host, url?.port == nil { decisionHandler(.allow) }
        else { decisionHandler(.cancel) }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!){ refresh() }
    nonisolated func photoLibraryDidChange(_ changeInstance: PHChange){
        Task { @MainActor in self.refresh() }
    }
    func disable(){
        generation += 1
        UserDefaults.standard.removeObject(forKey:"owner")
        if watching { PHPhotoLibrary.shared().unregisterChangeObserver(self); watching=false }
        enabled=false; message="Liaison désactivée"
    }
    func enable(){
        Task {
            guard let id = try? await web.evaluateJavaScript("window.klAlbumOwner?.id") as? String else {message="Ouvre ton profil et réessaie.";return}
            let access = await PHPhotoLibrary.requestAuthorization(for:.readWrite)
            guard access == .authorized else {message="Accès complet requis pour lire les albums. Import manuel disponible.";return}
            UserDefaults.standard.set(id,forKey:"owner")
            enabled=true;refresh()
        }
    }
    func refresh(){
        guard enabled, UIApplication.shared.applicationState == .active else{return}
        if running {again=true;return}
        running=true
        Task {
            defer {running=false;if again {again=false;refresh()}}
            do {try await sync(generation)}
            catch {if enabled {message="Import suspendu. Vérifie le profil, le réseau et l’espace disponible."}}
        }
    }
    func sync(_ revision:Int) async throws {
        guard let id=owner,PHPhotoLibrary.authorizationStatus(for:.readWrite) == .authorized else {message="Vérifie l’accès à Photos.";return}
        if !watching {PHPhotoLibrary.shared().register(self);watching=true}
        for _ in 0..<15 {
            if (try? await web.evaluateJavaScript("window.klAlbumOwner?.id") as? String) == id {break}
            try await Task.sleep(nanoseconds:400_000_000)
        }
        guard (try? await web.evaluateJavaScript("window.klAlbumOwner?.id") as? String) == id else {message="Ouvre le profil lié à Photos.";return}
        let options=PHFetchOptions()
        options.predicate=NSPredicate(format:"title == %@", "Entraînement")
        let albums=PHAssetCollection.fetchAssetCollections(with:.album,subtype:.any,options:options)
        guard albums.count==1, let album=albums.firstObject else {message="Il faut un seul album nommé Entraînement.";return}
        let filter=PHFetchOptions()
        filter.predicate=NSPredicate(format:"mediaType == %d",PHAssetMediaType.video.rawValue)
        let videos=PHAsset.fetchAssets(in:album,options:filter)
        var added=0
        for i in 0..<videos.count {
            let asset=videos.object(at:i)
            let key=SHA256.hash(data:Data(asset.localIdentifier.utf8)).map{String(format:"%02x",$0)}.joined()
            @MainActor func send(_ op:String,_ value:String="",_ mime:String="") async throws -> Any? {
                guard revision==generation,owner==id,UIApplication.shared.applicationState == .active,web.url?.host==site.host else {throw CancellationError()}
                return try await web.callAsyncJavaScript("return await window.klPhotos(owner,op,asset,value,mime)",arguments:["owner":id,"op":op,"asset":key,"value":value,"mime":mime],in:nil,contentWorld:.page)
            }
            let state=try await send("begin") as? String
            if state=="exists" {continue}
            guard state=="ready" else {throw CancellationError()}
            guard let r=PHAssetResource.assetResources(for:asset).first(where:{$0.type == .video || $0.type == .fullSizeVideo}) else {continue}
            message="Import de la vidéo \(i+1) / \(videos.count)"
            let path=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            defer {try? FileManager.default.removeItem(at:path)}
            let network=PHAssetResourceRequestOptions()
            network.isNetworkAccessAllowed=true
            try await PHAssetResourceManager.default().writeData(for:r,toFile:path,options:network)
            let file=try FileHandle(forReadingFrom:path)
            defer {try? file.close()}
            while let data=try file.read(upToCount:512*1024), !data.isEmpty {
                guard try await send("chunk",data.base64EncodedString()) as? Bool == true else {throw CancellationError()}
            }
            let type=UTType(r.uniformTypeIdentifier)?.preferredMIMEType ?? "video/quicktime"
            guard try await send("finish",r.originalFilename,type) as? Bool == true else {throw CancellationError()}
            added+=1
        }
        message="Entraînement · \(added) ajout(s)"
    }
}