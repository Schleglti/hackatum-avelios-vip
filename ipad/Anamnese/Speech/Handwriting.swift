import PencilKit
import SwiftUI
import Vision

/// A paper-like pad for the Apple Pencil (or a finger). The ink is kept; "In Text umwandeln" reads the
/// handwriting with Apple's on-device text recognition and hands back typed sentences to edit.
struct HandwritingPad: View {
    @Binding var drawingData: Data?
    let languages: [String]
    var height: CGFloat = 200
    let onText: (String) -> Void
    @State private var drawing = PKDrawing()
    @State private var reading = false
    @State private var note: String?
    @State private var finger = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            CanvasView(drawing: $drawing, fingerDraws: finger)
                .frame(height: height)
                .background(PaperLines())
                .clipShape(.rect(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(Theme.hairline, lineWidth: 1))
                .accessibilityLabel(Text(tr("Handschrift-Feld", "Handwriting pad")))
            HStack(spacing: 10) {
                Button { Task { await convert() } } label: {
                    Label(reading ? tr("Lese …", "Reading …") : tr("In Text umwandeln", "Convert to text"), systemImage: "text.viewfinder")
                        .frame(minHeight: Theme.minTapTarget).padding(.horizontal, 6)
                }
                .buttonStyle(.glassProminent)
                .disabled(drawing.strokes.isEmpty || reading)
                Button(role: .destructive) { drawing = PKDrawing() } label: {
                    Label(tr("Löschen", "Clear"), systemImage: "eraser").frame(minHeight: Theme.minTapTarget).padding(.horizontal, 6)
                }
                .buttonStyle(.glass)
                .disabled(drawing.strokes.isEmpty)
                FingerToggle(on: $finger)
                if let note { Text(note).font(.caption).foregroundStyle(.secondary) }
            }
        }
        .onAppear { if let drawingData, let d = try? PKDrawing(data: drawingData) { drawing = d } }
        .onChange(of: drawing) { _, d in drawingData = d.strokes.isEmpty ? nil : d.dataRepresentation() }
    }

    private func convert() async {
        reading = true
        defer { reading = false }
        // Black ink on white, a little padding around it: what text recognition reads best.
        let bounds = drawing.bounds.insetBy(dx: -20, dy: -20)
        let ink = drawing.image(from: bounds, scale: 2)
        let page = UIGraphicsImageRenderer(size: ink.size).image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(origin: .zero, size: ink.size))
            ink.draw(at: .zero)
        }
        guard let cg = page.cgImage else { return }
        let text = await Self.recognize(cg, languages: languages)
        if text.isEmpty {
            note = tr("Nichts erkannt. Etwas größer schreiben?", "Nothing recognised. Try writing larger?")
        } else {
            note = nil
            onText(text)
        }
    }

    private nonisolated static func recognize(_ image: CGImage, languages: [String]) async -> String {
        await Task.detached {
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = true
            request.recognitionLanguages = languages
            try? VNImageRequestHandler(cgImage: image).perform([request])
            let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
            return lines.joined(separator: " ")
        }.value
    }
}

/// Faint ruled lines, like a notepad.
private struct PaperLines: View {
    var body: some View {
        Canvas { ctx, size in
            ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .color(.white))
            var y = 40.0
            while y < size.height {
                var line = Path()
                line.move(to: CGPoint(x: 12, y: y))
                line.addLine(to: CGPoint(x: size.width - 12, y: y))
                ctx.stroke(line, with: .color(Color(red: 0.83, green: 0.87, blue: 0.96)), lineWidth: 1)
                y += 40
            }
        }
    }
}

struct CanvasView: UIViewRepresentable {
    @Binding var drawing: PKDrawing
    var ink: UIColor = .black
    var width: CGFloat = 3
    /// Off: only the Apple Pencil draws, fingers scroll the page. On: fingers draw too.
    var fingerDraws = false

    func makeUIView(context: Context) -> PKCanvasView {
        let v = PKCanvasView()
        v.backgroundColor = .clear
        v.isOpaque = false
        v.drawingPolicy = fingerDraws ? .anyInput : .pencilOnly
        v.tool = PKInkingTool(.pen, color: ink, width: width)
        v.overrideUserInterfaceStyle = .light // black ink on paper, also in dark mode
        v.isScrollEnabled = false             // a finger on the pad scrolls the page, not the pad
        v.drawing = drawing
        v.delegate = context.coordinator
        return v
    }

    func updateUIView(_ v: PKCanvasView, context: Context) {
        if v.drawing != drawing { v.drawing = drawing }
        v.drawingPolicy = fingerDraws ? .anyInput : .pencilOnly
    }

    func makeCoordinator() -> Coordinator { Coordinator(drawing: $drawing) }

    final class Coordinator: NSObject, PKCanvasViewDelegate {
        var drawing: Binding<PKDrawing>
        init(drawing: Binding<PKDrawing>) { self.drawing = drawing }
        func canvasViewDrawingDidChange(_ canvasView: PKCanvasView) { drawing.wrappedValue = canvasView.drawing }
    }
}

/// Lets a finger draw (for iPads without a Pencil). Off by default so the page still scrolls.
struct FingerToggle: View {
    @Binding var on: Bool
    var body: some View {
        Toggle(isOn: $on) {
            Label(tr("Mit Finger", "With finger"), systemImage: "hand.draw")
        }
        .toggleStyle(.button)
        .font(.subheadline)
        .frame(minHeight: Theme.minTapTarget)
        .accessibilityHint(Text(tr("Ohne: nur der Apple Pencil zeichnet, der Finger scrollt.", "Off: only the Apple Pencil draws; a finger scrolls.")))
    }
}
