import SwiftUI

/// The web application's scorecard: the score, five bars with what was left out (critical in pink),
/// what each answer in the conversation means, and the red flags that were never asked.
struct ScorecardView: View {
    let card: Scorecard
    static let critical = Color(red: 0.76, green: 0.09, blue: 0.48)

    private func tone(_ v: Int) -> Color { v >= 90 ? Theme.done : v >= 60 ? Theme.partial : Theme.redFlag }

    var body: some View {
        VStack(alignment: .leading, spacing: Theme.spacing) {
            VStack(alignment: .leading, spacing: 14) {
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text("\(card.score)").font(.system(size: 64, weight: .bold, design: .rounded)).foregroundStyle(Theme.ink)
                    Text("/100").font(.title3).foregroundStyle(.secondary)
                    Spacer()
                    if card.critical > 0 {
                        Label(tr("\(card.critical) kritisch fehlend", "\(card.critical) critical missing"), systemImage: "xmark")
                            .font(.subheadline.weight(.semibold)).foregroundStyle(Self.critical)
                    }
                }
                ForEach(card.bars, id: \.id) { b in
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 14) {
                            Text(b.label).font(.body.weight(.semibold)).foregroundStyle(Theme.ink).frame(width: 170, alignment: .leading)
                            ProgressView(value: Double(b.value), total: 100).tint(tone(b.value))
                            Text("\(b.value) %").font(.body.weight(.bold).monospacedDigit()).foregroundStyle(tone(b.value)).frame(width: 64, alignment: .trailing)
                        }
                        if let m = b.missing, !m.isEmpty {
                            (Text(tr("fehlt: ", "missing: ")).foregroundStyle(.secondary)
                             + m.enumerated().map { i, x in
                                Text(x + (i < m.count - 1 ? ", " : "")).fontWeight(.semibold)
                                    .foregroundStyle((b.critical ?? []).contains(x) ? Self.critical : Theme.ink)
                             }.reduce(Text(""), +))
                                .font(.subheadline).padding(.leading, 184)
                        }
                    }
                    .padding(.vertical, 4)
                    .accessibilityElement(children: .combine)
                }
            }
            .cardStyle()

            if !card.answers.isEmpty {
                Text(tr("Was jede Antwort bedeutet", "What each answer told you")).font(.display(.title3)).foregroundStyle(Theme.ink).padding(.top, 4)
                ForEach(card.answers, id: \.self) { a in
                    VStack(alignment: .leading, spacing: 8) {
                        Text(a.question).font(.body.weight(.semibold)).foregroundStyle(Theme.ink)
                        Text("„\(a.answer)“").italic().foregroundStyle(.secondary)
                        ForEach(a.findings, id: \.self) { f in
                            HStack(alignment: .top, spacing: 10) {
                                Image(systemName: f.written ? "checkmark.circle.fill" : "xmark.circle.fill")
                                    .foregroundStyle(f.written ? Theme.done : Self.critical)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text((f.written ? tr("in deinen Notizen · ", "in your notes · ") : tr("gesagt, nicht notiert · ", "said, not written · ")) + f.topic)
                                        .font(.subheadline.weight(.semibold)).foregroundStyle(f.written ? Theme.done : Self.critical)
                                    Text(f.meaning).font(.subheadline).foregroundStyle(Theme.ink)
                                }
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .cardStyle()
                }
            }

            if !card.red_flags_open.isEmpty {
                Text(tr("Red Flags, nie gefragt", "Red flags you never asked")).font(.display(.title3)).foregroundStyle(Self.critical).padding(.top, 4)
                ForEach(card.red_flags_open, id: \.self) { g in
                    HStack(alignment: .top, spacing: 12) {
                        Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(Self.critical).font(.title3)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(g.ask).font(.body.weight(.semibold)).foregroundStyle(Theme.ink)
                            Text(g.why).font(.subheadline).foregroundStyle(.secondary)
                            Text(tr("Quelle: ", "Source: ") + g.cite).font(.caption).foregroundStyle(.tertiary)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .cardStyle()
                }
            }
        }
    }
}
