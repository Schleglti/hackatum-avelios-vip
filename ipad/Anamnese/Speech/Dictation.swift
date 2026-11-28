import AVFoundation
import Observation
import Speech

/// Apple's on-device speech recognition, writing into whichever text the user is dictating into.
/// One recording at a time; `target` says which field or answer is listening.
@Observable
final class Dictation {
    private(set) var target: String?
    private(set) var partial = ""
    var error: String?

    private var engine: AVAudioEngine?
    private var task: SFSpeechRecognitionTask?
    private var onText: ((String) -> Void)?

    func isRecording(_ id: String) -> Bool { target == id }

    /// Starts listening for `id`. `onText` gets the full transcript so far, each time it changes.
    func toggle(_ id: String, locale: String, onText: @escaping (String) -> Void) {
        if target == id { stop(); return }
        stop()
        Task { await start(id, locale: locale, onText: onText) }
    }

    private func start(_ id: String, locale: String, onText: @escaping (String) -> Void) async {
        guard await Self.authorized() else {
            error = "Bitte Mikrofon und Spracherkennung in den Einstellungen erlauben."
            return
        }
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: locale)), recognizer.isAvailable else {
            error = "Spracherkennung für \(locale) ist nicht verfügbar."
            return
        }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true, options: .notifyOthersOnDeactivation)

            let request = SFSpeechAudioBufferRecognitionRequest()
            request.shouldReportPartialResults = true
            request.addsPunctuation = true
            // Patient answers stay on the iPad when the device supports it.
            if recognizer.supportsOnDeviceRecognition { request.requiresOnDeviceRecognition = true }

            let engine = AVAudioEngine()
            let input = engine.inputNode
            input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0), block: Self.tap(RequestBox(request)))
            engine.prepare()
            try engine.start()

            self.engine = engine
            self.onText = onText
            target = id
            partial = ""
            error = nil
            task = recognizer.recognitionTask(with: request, resultHandler: Self.handler { [weak self] text, final in
                Task { @MainActor in self?.received(text, final: final) }
            })
        } catch {
            self.error = error.localizedDescription
            stop()
        }
    }

    func stop() {
        engine?.stop()
        engine?.inputNode.removeTap(onBus: 0)
        task?.finish()
        engine = nil
        task = nil
        target = nil
        onText = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func received(_ text: String?, final: Bool) {
        if let text {
            partial = text
            onText?(text)
        }
        if final { stop() }
    }

    // The audio tap and the recognition callback run off the main thread: build them outside
    // the main actor, so Swift does not assume (and assert) main-thread isolation inside them.
    private nonisolated static func tap(_ box: RequestBox) -> AVAudioNodeTapBlock {
        { buffer, _ in box.request.append(buffer) }
    }

    private nonisolated static func handler(_ sink: @escaping @Sendable (String?, Bool) -> Void) -> @Sendable (SFSpeechRecognitionResult?, (any Error)?) -> Void {
        { result, error in
            if let result { sink(result.bestTranscription.formattedString, result.isFinal) }
            else if error != nil { sink(nil, true) }  // keep what was written; just stop
        }
    }

    private nonisolated static func authorized() async -> Bool {
        let speech = await withCheckedContinuation { c in
            SFSpeechRecognizer.requestAuthorization { c.resume(returning: $0 == .authorized) }
        }
        return speech ? await AVAudioApplication.requestRecordPermission() : false
    }
}

private nonisolated final class RequestBox: @unchecked Sendable {
    let request: SFSpeechAudioBufferRecognitionRequest
    init(_ request: SFSpeechAudioBufferRecognitionRequest) { self.request = request }
}
