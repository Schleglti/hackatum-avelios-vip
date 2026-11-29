import Charts
import SwiftUI

/// The evaluation laid out like the website's "Your evaluation": first glance only the score with a small progress
/// graph and the five bars; a bar opens what was missing; everything with text sits behind "Feedback and details".
struct WebEvaluationView: View {
    let e: Evaluation
    /// Earlier scores, oldest first (the progress line ends with today).
    let past: [Int]
    @State private var more = false

    private var score: Int? { e.scorecard?.score ?? e.score }
    private var critical: Int { e.scorecard?.critical ?? 0 }

    static func tone(_ v: Int) -> Color { v < 50 ? Theme.crit : v < 75 ? Theme.partial : Theme.done }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 14) { scoreBox.frame(width: 300); progressBox }
                VStack(spacing: 14) { scoreBox; progressBox }
            }
            if let bars = e.scorecard?.bars, !bars.isEmpty {
                VStack(spacing: 0) {
                    ForEach(bars, id: \.id) { b in
                        BarRow(bar: b)
                        if b.id != bars.last?.id { Divider().overlay(Theme.hairline) }
                    }
                }
                .padding(.horizontal, 18)
                .webBox()
            }
            DisclosureGroup(isExpanded: $more) {
                details.padding(.top, 10)
            } label: {
                Text(tr("Feedback und Details", "Feedback and details")).font(.body.weight(.medium)).foregroundStyle(Theme.med)
            }
            .tint(Theme.med)
            .padding(.top, 4)
        }
    }

    // --- first glance ---

    private var scoreBox: some View {
        VStack(alignment: .leading, spacing: 8) {
            Caption(tr("Ergebnis heute", "Score today"))
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(score.map(String.init) ?? "–").font(.system(size: 68, weight: .medium)).monospacedDigit().foregroundStyle(Theme.ink)
                Text("/100").font(.title3).foregroundStyle(Theme.ink2)
            }
            VStack(alignment: .leading, spacing: 6) {
                if let s = score, let last = past.last {
                    let d = s - last
                    Chip(text: d >= 0 ? "▲ +\(d) " + tr("seit letzter Sitzung", "vs last session") : "▼ \(d) " + tr("seit letzter Sitzung", "vs last session"),
                         fg: d >= 0 ? Theme.done : Theme.crit, bg: d >= 0 ? Color(red: 0.90, green: 0.96, blue: 0.93) : Color(red: 0.96, green: 0.91, blue: 0.98))
                }
                if critical > 0 {
                    Chip(text: tr("\(critical) kritisch fehlend", "\(critical) critical missing"), fg: Theme.crit, bg: Color(red: 0.96, green: 0.91, blue: 0.98))
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .webBox()
    }

    private var progressBox: some View {
        let pts = Array((past + [score].compactMap { $0 }).enumerated())
        return VStack(alignment: .leading, spacing: 8) {
            Caption(tr("Fortschritt", "Progress"))
            Chart {
                ForEach(pts, id: \.offset) { i, v in
                    AreaMark(x: .value("n", i), y: .value("score", v))
                        .foregroundStyle(LinearGradient(colors: [Theme.done.opacity(0.16), Theme.done.opacity(0)], startPoint: .top, endPoint: .bottom))
                    LineMark(x: .value("n", i), y: .value("score", v)).foregroundStyle(Theme.neutral).lineStyle(StrokeStyle(lineWidth: 2.5, lineCap: .round))
                    PointMark(x: .value("n", i), y: .value("score", v))
                        .symbolSize(i == pts.count - 1 ? 110 : 55)
                        .foregroundStyle(i == pts.count - 1 ? Theme.done : Theme.neutral)
                        .annotation(position: .top, spacing: 4) {
                            Text("\(v)").font(.system(size: i == pts.count - 1 ? 15 : 12, weight: .medium))
                                .foregroundStyle(i == pts.count - 1 ? Theme.ink : Theme.ink2)
                        }
                }
            }
            .chartYScale(domain: 0...115)
            .chartXScale(range: .plotDimension(padding: 22))   // room for the first and last labels
            .chartYAxis(.hidden)
            .chartXAxis {
                AxisMarks(values: pts.map(\.offset)) { v in
                    AxisValueLabel { Text((v.as(Int.self) ?? 0) == pts.count - 1 ? tr("Heute", "Today") : "\((v.as(Int.self) ?? 0) + 1)").font(.caption).foregroundStyle(Theme.ink2) }
                }
            }
            .frame(height: 130)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .webBox()
    }

    // --- behind the toggle ---

    @ViewBuilder private var details: some View {
        VStack(alignment: .leading, spacing: 16) {
            if e.verdict != nil || e.teaching_point != nil || e.diagnosis != nil {
                VStack(alignment: .leading, spacing: 10) {
                    if let v = e.verdict { Chip(text: v, fg: Theme.ink, bg: Theme.panel) }
                    if let d = e.diagnosis {
                        Label((d.named == true ? tr("Verdachtsdiagnose passt", "Working diagnosis fits") : tr("Verdachtsdiagnose prüfen", "Check the working diagnosis")) + (d.expected.map { ": \($0)" } ?? ""),
                              systemImage: d.named == true ? "checkmark.circle" : "exclamationmark.circle")
                            .font(.subheadline.weight(.medium)).foregroundStyle(d.named == true ? Theme.done : Theme.partial)
                        if let c = d.comment, !c.isEmpty { Text(c).font(.subheadline).foregroundStyle(Theme.ink) }
                    }
                    if let f = e.presentationFeedback { Text("„\(f)“").font(.subheadline).foregroundStyle(Theme.ink) }
                }
                .frame(maxWidth: .infinity, alignment: .leading).padding(18).webBox()
            }
            let asks = (e.follow_up ?? []).map { ($0.question, $0.why, $0.source) } + (e.plan_gaps ?? []).map { ($0.ask.replacingOccurrences(of: "(Plan) ", with: ""), nil as String?, $0.cite) }
            if !asks.isEmpty {
                Caption(tr("Nächstes Mal fragen", "Ask next time"))
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(asks.enumerated()), id: \.offset) { i, a in
                        HStack(alignment: .top, spacing: 12) {
                            Text("\(i + 1)").font(.caption.weight(.semibold)).foregroundStyle(Theme.med)
                                .frame(width: 24, height: 24).background(Theme.med.opacity(0.1), in: .circle)
                            VStack(alignment: .leading, spacing: 3) {
                                Text("„\(a.0)“").font(.body.weight(.medium)).foregroundStyle(Theme.ink)
                                if let w = a.1 { Text(w).font(.subheadline).foregroundStyle(Theme.ink2) }
                                if let s = a.2 { Text(s).font(.caption).foregroundStyle(Theme.ink2) }
                            }
                        }
                        .padding(.vertical, 12)
                        if i < asks.count - 1 { Divider().overlay(Theme.hairline) }
                    }
                }
                .padding(.horizontal, 18).webBox()
            }
            if let t = e.teaching_point {
                HStack(alignment: .top, spacing: 12) {
                    Image(systemName: "lightbulb").foregroundStyle(Theme.med)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(tr("Merksatz", "Teaching point")).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                        Text(t).font(.subheadline).foregroundStyle(Theme.ink)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading).padding(18).webBox()
            }
            if let sc = e.scorecard, !sc.answers.isEmpty {
                Caption(tr("Was jede Antwort bedeutet", "What each answer told you"))
                ForEach(sc.answers, id: \.self) { a in
                    VStack(alignment: .leading, spacing: 8) {
                        Text(a.question).font(.body.weight(.medium)).foregroundStyle(Theme.ink)
                        Text("„\(a.answer)“").italic().foregroundStyle(Theme.ink2)
                        ForEach(a.findings, id: \.self) { f in
                            HStack(alignment: .top, spacing: 8) {
                                Circle().fill(f.written ? Theme.done : Theme.crit).frame(width: 7, height: 7).padding(.top, 6)
                                Text((f.written ? tr("notiert · ", "written · ") : tr("gesagt, nicht notiert · ", "said, not written · ")) + f.topic + " — " + f.meaning)
                                    .font(.subheadline).foregroundStyle(Theme.ink)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(18).webBox()
                }
            }
            if let sc = e.scorecard, !sc.red_flags_open.isEmpty {
                Caption(tr("Red Flags, nie gefragt", "Red flags you never asked"))
                ForEach(sc.red_flags_open, id: \.self) { g in
                    VStack(alignment: .leading, spacing: 3) {
                        HStack(spacing: 8) {
                            Text(g.ask).font(.body.weight(.medium)).foregroundStyle(Theme.ink)
                            Chip(text: tr("KRITISCH", "CRITICAL"), fg: Theme.crit, bg: Color(red: 0.96, green: 0.91, blue: 0.98))
                        }
                        Text(g.why).font(.subheadline).foregroundStyle(Theme.ink2)
                        Text(g.cite).font(.caption).foregroundStyle(Theme.ink2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(18).webBox()
                }
            }
        }
    }
}

/// One criterion: label, a thin bar, the percentage; tap to see what was missing (critical marked).
private struct BarRow: View {
    let bar: Scorecard.Bar
    @State private var open = false
    var body: some View {
        let c = WebEvaluationView.tone(bar.value)
        VStack(alignment: .leading, spacing: 8) {
            Button { withAnimation(.smooth(duration: 0.2)) { open.toggle() } } label: {
                HStack(spacing: 18) {
                    Text(bar.label).font(.body).foregroundStyle(Theme.ink).frame(width: 150, alignment: .leading)
                    GeometryReader { g in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Theme.track)
                            Capsule().fill(c).frame(width: g.size.width * CGFloat(min(max(bar.value, 0), 100)) / 100)
                        }
                    }
                    .frame(height: 6)
                    Text("\(bar.value)%").font(.body.weight(.medium)).monospacedDigit().foregroundStyle(c).frame(width: 52, alignment: .trailing)
                }
                .padding(.vertical, 15)
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .accessibilityElement(children: .combine)
            if open, let m = bar.missing, !m.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(m, id: \.self) { x in
                        let crit = (bar.critical ?? []).contains(x)
                        HStack(spacing: 8) {
                            Circle().fill(crit ? Theme.crit : Theme.partial).frame(width: 6, height: 6)
                            Text(x).font(.subheadline).foregroundStyle(Theme.ink)
                            if crit { Chip(text: tr("KRITISCH", "CRITICAL"), fg: Theme.crit, bg: Color(red: 0.96, green: 0.91, blue: 0.98)) }
                        }
                    }
                }
                .padding(.leading, 168).padding(.bottom, 14)
                .transition(.opacity)
            }
        }
    }
}

/// Small uppercase caption above a box ("SCORE TODAY").
struct Caption: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View { Text(text.uppercased()).font(.caption.weight(.medium)).tracking(1).foregroundStyle(Theme.ink2) }
}

/// A small coloured tag, like the website's chips.
struct Chip: View {
    let text: String
    let fg: Color
    let bg: Color
    var body: some View {
        Text(text).font(.caption.weight(.medium)).foregroundStyle(fg).padding(.horizontal, 8).padding(.vertical, 3)
            .background(bg, in: .rect(cornerRadius: 6)).fixedSize()
    }
}

extension View {
    /// The website's white box: white, a light hairline, 12 pt corners.
    func webBox() -> some View {
        background(Theme.field, in: .rect(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(Theme.hairline, lineWidth: 1))
    }
}
