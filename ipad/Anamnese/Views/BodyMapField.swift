import PencilKit
import SwiftUI

/// "Schmerz einzeichnen": pick a figure, mark location and radiation in red with the pen or a finger.
/// Each figure keeps its own marks (stored in the note's `drawings` under `body-<figure>`).
struct BodyMapField: View {
    @Binding var session: NoteSession
    @State private var figure: BodyFigure = .front
    @State private var drawing = PKDrawing()
    @State private var finger = false

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            // Figures as chips that wrap: never a sideways scroll.
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { chips(BodyFigure.allCases) }
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 8) { chips([.front, .back, .abdomen]) }
                    HStack(spacing: 8) { chips([.thoraxVentral, .thoraxDorsal]) }
                }
            }
            ZStack {
                BodyFigureView(figure: figure)
                // shortcut: marks are stored in the canvas's points; the figure keeps its aspect ratio, so they line up
                // as long as the field has the same width. Store them in 0…1 coordinates if widths start to differ.
                CanvasView(drawing: $drawing, ink: .systemRed, width: 5, fingerDraws: finger)
            }
            .aspectRatio(figure.aspect, contentMode: .fit)
            .frame(maxWidth: .infinity, maxHeight: 440)
            .id(figure)  // a fresh canvas per figure

            HStack {
                Spacer()
                FingerToggle(on: $finger)
                Button(role: .destructive) { drawing = PKDrawing() } label: {
                    Label(tr("Löschen", "Clear"), systemImage: "eraser").font(.subheadline)
                }
                .buttonStyle(.borderless)
                .disabled(drawing.strokes.isEmpty)
            }
        }
        .onAppear(perform: load)
        .onChange(of: figure) { load() }
        .onChange(of: drawing) { _, d in save(d) }
    }

    private func chips(_ figures: [BodyFigure]) -> some View {
        ForEach(figures) { f in
            let on = f == figure
            let marked = session.drawings?[f.drawingKey] != nil
            Button { figure = f } label: {
                HStack(spacing: 6) {
                    Text(f.label)
                    if marked { Circle().fill(on ? Color.white : Theme.redFlag).frame(width: 7, height: 7) }
                }
                .font(.subheadline.weight(on ? .semibold : .regular))
                .foregroundStyle(on ? .white : Theme.ink)
                .padding(.horizontal, 14).frame(minHeight: 40)
                .background(on ? Theme.med : Theme.field, in: .capsule)
                .overlay(Capsule().strokeBorder(on ? .clear : Theme.hairline, lineWidth: 1))
                .fixedSize()
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(f.label + (marked ? tr(", eingezeichnet", ", marked") : "")))
            .accessibilityAddTraits(on ? .isSelected : [])
        }
    }

    private func load() {
        drawing = session.drawings?[figure.drawingKey].flatMap { try? PKDrawing(data: $0) } ?? PKDrawing()
    }

    private func save(_ d: PKDrawing) {
        var all = session.drawings ?? [:]
        all[figure.drawingKey] = d.strokes.isEmpty ? nil : d.dataRepresentation()
        session.drawings = all.isEmpty ? nil : all
    }
}
