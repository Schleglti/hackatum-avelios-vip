import AVFoundation
import SwiftUI

/// Live: ask Emma by voice. The question is dictated on the iPad, sent to the website's /api/offscript (the avatar's
/// own patient: OpenAI as Emma, ElevenLabs voice) and her spoken reply is played and written in as the answer.
struct TalkToEmma: View {
    @Binding var session: NoteSession
    @Environment(Store.self) private var store
    @Environment(Dictation.self) private var dictation
    @State private var heard = ""
    @State private var thinking = false
    @State private var error: String?
    @State private var player: AVAudioPlayer?

    private let id = "emma"

    var body: some View {
        let listening = dictation.isRecording(id)
        HStack(spacing: 14) {
            Button(action: tap) {
                Image(systemName: listening ? "stop.circle.fill" : "mic.circle.fill")
                    .font(.system(size: 46)).foregroundStyle(listening ? .red : Theme.med)
                    .symbolEffect(.pulse, isActive: listening)
            }
            .buttonStyle(.plain)
            .disabled(thinking)
            .accessibilityLabel(Text(listening ? tr("Frage beenden", "Stop asking") : tr("Emma fragen", "Ask Emma")))
            VStack(alignment: .leading, spacing: 2) {
                Text(thinking ? tr("Emma antwortet …", "Emma is answering …")
                     : listening ? (heard.isEmpty ? tr("Ich höre zu …", "Listening …") : heard)
                     : tr("Tippen und Emma fragen", "Tap and ask Emma"))
                    .font(.headline).foregroundStyle(Theme.ink).lineLimit(2)
                if let error { Text(error).font(.caption).foregroundStyle(Theme.redFlag) }
            }
            Spacer()
            if thinking { ProgressView() }
        }
        .padding(.vertical, 4)
    }

    private func tap() {
        if dictation.isRecording(id) {
            dictation.stop()
            let q = heard.trimmingCharacters(in: .whitespacesAndNewlines)
            heard = ""
            if !q.isEmpty { Task { await ask(q) } }
        } else {
            heard = ""; error = nil
            dictation.toggle(id, locale: session.language) { heard = $0 }
        }
    }

    private func ask(_ question: String) async {
        let history = session.questions.map { ["student": $0.question, "patient": $0.answer] }
        let q = AskedQuestion(question: question)
        withAnimation(.smooth) { session.questions.append(q) }
        thinking = true
        defer { thinking = false }
        do {
            let reply = try await APIClient(store.serverURL).askPatient(question, history: history)
            if let i = session.questions.firstIndex(where: { $0.id == q.id }) {
                withAnimation(.smooth) { session.questions[i].answer = reply.text }
            }
            if let b64 = reply.audio, let data = Data(base64Encoded: b64) {
                try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
                try? AVAudioSession.sharedInstance().setActive(true)
                player = try? AVAudioPlayer(data: data)
                player?.play()
            }
        } catch {
            self.error = error.localizedDescription
        }
    }
}
