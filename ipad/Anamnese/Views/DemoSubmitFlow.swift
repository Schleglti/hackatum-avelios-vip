import SwiftUI

/// Demo submit: creates the session on the web application, sends notes and questions, opens the web app
/// on that session and keeps its evaluation for the Evaluations screen.
struct DemoSubmitFlow: View {
    @Environment(Store.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @Binding var session: NoteSession
    @State private var sent = false
    @State private var failure: String?

    var body: some View {
        ZStack {
            Theme.page.ignoresSafeArea()
            VStack(spacing: 22) {
                ZStack {
                    Circle().stroke(Theme.hairline, lineWidth: 6).frame(width: 90, height: 90)
                    if failure != nil {
                        Image(systemName: "exclamationmark.circle.fill").font(.system(size: 90)).foregroundStyle(Theme.redFlag)
                    } else if sent {
                        Image(systemName: "checkmark.circle.fill").font(.system(size: 90)).foregroundStyle(Theme.done)
                            .transition(.scale.combined(with: .opacity))
                    } else {
                        ProgressView().controlSize(.extraLarge).tint(Theme.med)
                    }
                }
                Text(failure != nil ? tr("Nicht gesendet", "Not sent") : sent ? tr("Gesendet", "Sent") : tr("Wird gesendet …", "Submitting …"))
                    .font(.display(.title)).foregroundStyle(Theme.ink)
                    .contentTransition(.opacity)
                Text(failure ?? (sent ? tr("Die Auswertung erscheint auf dem Mac", "The evaluation appears on the Mac") : tr("An die Web-Anwendung", "To the web application")))
                    .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
                    .contentTransition(.opacity)
                if failure != nil {
                    Button(tr("Schließen", "Close")) { dismiss() }.buttonStyle(.glassProminent)
                }
            }
            .padding(40)
        }
        .task { await submit() }
    }

    private func submit() async {
        // The team's stage server first (the website on the Mac shows the evaluation); else this repo's server.py.
        if let api = try? APIClient(store.serverURL), (try? await api.sendToStage(session, code: store.sessionCode)) != nil {
            session.submitted = .now
            // demo: the prepared evaluation, shown in Evaluations like on the website; live: the website evaluates
            if session.isDemo == true { session.evaluation = Demo.evaluation; session.status = .evaluated } else { session.status = .submitted }
            withAnimation(.spring(duration: 0.5)) { sent = true }
            try? await Task.sleep(for: .seconds(1.4))
            dismiss()
            return
        }
        do {
            let api = try APIClient(store.serverURL)
            let code = try await api.createSession(caseID: Demo.caseID)
            try await api.submit(session, code: code)
            session.serverCode = code
            session.status = .submitted
            session.submitted = .now
            withAnimation(.spring(duration: 0.5)) { sent = true }
            // The offline review is ready almost at once; keep it for Evaluations.
            try? await Task.sleep(for: .seconds(1))
            if let e = try? await api.result(code: code) { session.evaluation = e; session.status = .evaluated }
            openURL(api.page(code: code))
            dismiss()
        } catch {
            failure = tr("\(store.serverURL) nicht erreichbar: \(error.localizedDescription) Adresse unter Einstellungen.",
                         "Could not reach \(store.serverURL): \(error.localizedDescription) Set the address in Settings.")
        }
    }
}
