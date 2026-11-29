// AMI Pitch: the pitch deck (web/present) in its own full-screen window, with microphone, speech recognition and
// sound always allowed. No browser prompts: macOS asks once, the first time the app runs, and remembers.
//   build: tools/pitch-app/build.sh   ·   run: open "tools/pitch-app/AMI Pitch.app"   (the server must be running)
import AppKit
import AVFoundation
import Speech
import WebKit

let deckURL = URL(string: ProcessInfo.processInfo.environment["AMI_DECK"] ?? "http://localhost:8000/web/present/")!

// AMI_RECORD=<out.mp4>: record Emma's cold open (her 3D view at 1920x1080) to a video file, then quit (tools/pitch-app/record_cold.sh)
let recordOut = ProcessInfo.processInfo.environment["AMI_RECORD"]
let recordURL = URL(string: "http://localhost:8000/frontend/patient_sit.html?room=hospital&mode=live&cold=1")!

final class Delegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    var window: NSWindow!
    var web: WKWebView!

    func applicationDidFinishLaunching(_ note: Notification) {
        // macOS's own one-time questions, now at launch (never during the pitch)
        AVCaptureDevice.requestAccess(for: .audio) { _ in }
        SFSpeechRecognizer.requestAuthorization { _ in }

        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []          // sound plays without a click, in every frame
        config.preferences.isElementFullscreenEnabled = true
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")
        config.userContentController.add(self, name: "save")
        web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.isInspectable = true
        web.customUserAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"

        let screen = recordOut != nil ? NSRect(x: 0, y: 0, width: 1920, height: 1080) : (NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1600, height: 900))
        window = NSWindow(contentRect: screen, styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false)
        window.title = "AMI Pitch"
        window.contentView = web
        window.collectionBehavior = [.fullScreenPrimary]
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(web)
        NSApp.activate(ignoringOtherApps: true)
        if recordOut == nil { window.toggleFullScreen(nil) }
        web.load(URLRequest(url: recordOut != nil ? recordURL : deckURL))
    }

    // Microphone for every frame of the deck: granted, no prompt
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo,
                 type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(.grant)
    }
    // Speech recognition (WebKit asks its UI delegate through this selector): granted, no prompt
    @objc(_webView:requestSpeechRecognitionPermissionForOrigin:decisionHandler:)
    func webView(_ webView: WKWebView, requestSpeechRecognitionPermissionFor origin: WKSecurityOrigin, decisionHandler: @escaping (Bool) -> Void) {
        decisionHandler(true)
    }
    // AMI_SELFTEST=<file>: after the deck has loaded, check microphone, speech recognition and sound, write the result, quit
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if recordOut != nil { record(webView); return }
        guard let out = ProcessInfo.processInfo.environment["AMI_SELFTEST"] else { return }
        let js = """
        const r = {};
        try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); r.mic = st.getAudioTracks().length > 0; st.getTracks().forEach(t => t.stop()); } catch (e) { r.mic = 'error: ' + e.name; }
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        r.speechApi = !!SR;
        if (SR) r.speech = await new Promise(res => { const x = new SR(); let done = false; const fin = v => { if (!done) { done = true; try { x.abort(); } catch (e) {} res(v); } };
          x.onstart = () => fin('started'); x.onerror = e => fin('error: ' + e.error); try { x.start(); } catch (e) { fin('throw: ' + e.message); } setTimeout(() => fin('timeout'), 4000); });
        await new Promise(res => setTimeout(res, 12000));
        const w = document.getElementById('coldframe').contentWindow;
        try { r.coldCtx = w.head.audioCtx.state; } catch (e) { r.coldCtx = 'n/a'; }
        try { const a = new Audio('../../frontend/audio/emma/offscript_back.mp3'); a.volume = 0.01; await a.play(); r.autoplay = true; a.pause(); } catch (e) { r.autoplay = 'error: ' + e.name; }
        try { show(1); await new Promise(res => setTimeout(res, 2500)); r.coldSpeaking = w.head.isSpeaking; r.coldCtxAfter = w.head.audioCtx.state; } catch (e) { r.coldSpeaking = 'n/a ' + e.message; }
        return JSON.stringify(r);
        """
        webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
            let text: String
            switch result { case .success(let v): text = "\(v ?? "nil")"; case .failure(let e): text = "js error: \(e)" }
            try? text.write(toFile: out, atomically: true, encoding: .utf8)
            NSApp.terminate(nil)
        }
    }
    func record(_ webView: WKWebView) {
        let js = """
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const st = document.createElement('style'); st.textContent = '#panel, #status, #log, #subs { display: none !important; }'; document.head.append(st);
        for (let i = 0; i < 300 && !(window.__ready && window.coldOpen); i++) await sleep(100);
        await sleep(2500);   // she has faded in and settled
        const gl = document.querySelector('#avatar canvas');
        // WebKit clears the WebGL picture after showing it: copy every frame into a 2D canvas right after it is drawn
        const canvas = document.createElement('canvas'); canvas.width = 1920; canvas.height = 1080;
        const ctx = canvas.getContext('2d');
        const r = window.head.renderer, draw = r.render.bind(r);
        r.render = (...a) => { draw(...a); ctx.drawImage(gl, 0, 0, canvas.width, canvas.height); };
        const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/mp4', videoBitsPerSecond: 10000000 });
        const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        const stopped = new Promise(r => rec.onstop = r);
        rec.start(100); const t0 = performance.now();
        await sleep(600); window.coldOpen();
        let speak = null; for (let i = 0; i < 400 && speak === null; i++) { if (window.head.isSpeaking) speak = performance.now() - t0; else await sleep(5); }
        for (let i = 0; i < 300 && !window.__frozen; i++) await sleep(50);
        await sleep(1500); rec.stop(); await stopped;
        const blob = new Blob(chunks, { type: 'video/mp4' });
        const b64 = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
        window.webkit.messageHandlers.save.postMessage({ video: b64, speakMs: speak, w: canvas.width, h: canvas.height });
        return 'ok';
        """
        webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in if case .failure(let e) = r { print("record js error: \(e)"); exit(1) } }
    }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let out = recordOut, let body = message.body as? [String: Any], let b64 = body["video"] as? String, let data = Data(base64Encoded: b64) else { return }
        try? data.write(to: URL(fileURLWithPath: out))
        let meta = "{\"speakMs\": \(body["speakMs"] ?? "null"), \"w\": \(body["w"] ?? 0), \"h\": \(body["h"] ?? 0)}"
        try? meta.write(toFile: out + ".json", atomically: true, encoding: .utf8)
        NSApp.terminate(nil)
    }
    // Server not running yet: try again every 2 s instead of showing an error page
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { webView.load(URLRequest(url: deckURL)) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }
}

let app = NSApplication.shared
let delegate = Delegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
// a minimal menu, so ⌘Q quits and ⌘R reloads the deck
let menu = NSMenu(), item = NSMenuItem(); menu.addItem(item)
let sub = NSMenu()
sub.addItem(NSMenuItem(title: "Reload Deck", action: #selector(WKWebView.reload(_:)), keyEquivalent: "r"))
sub.addItem(NSMenuItem(title: "Quit AMI Pitch", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
item.submenu = sub
app.mainMenu = menu
app.run()
