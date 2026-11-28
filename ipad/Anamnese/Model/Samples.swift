import Foundation

/// Example evaluations so the Auswertungen screen can be shown before the server is connected.
/// They are marked `isSample` and can be removed in Einstellungen.
enum Samples {
    static func make() -> [NoteSession] {
        let now = Date()
        var miller = NoteSession(patientLabel: "Herr M., 65 J., Thoraxschmerz", templateIDs: ["de-anamnese"])
        miller.isSample = true
        miller.problem = .chestPain
        miller.created = now.addingTimeInterval(-3 * 86_400)
        miller.values = [
            "leitsymptom": "Retrosternaler Druckschmerz seit 12 h in Ruhe",
            "beschwerden": "Druck „wie ein Gewicht“, 7/10, Ausstrahlung linker Arm, keine Besserung in Ruhe, Luftnot seit Aufnahme.",
            "vorerkrankungen": "Diabetes mellitus Typ 2 (ED vor 10 J.)",
            "allergien": "keine bekannt",
            "nikotin": "1 Packung/d", "packungen": "1", "raucherjahre": "30",
            "familienanamnese": "Vater mit 58 J. an Herzinfarkt verstorben",
            "verdacht": "Akutes Koronarsyndrom",
            "prozedere": "EKG, Troponin",
        ]
        miller.medications = [Medication(wirkstoff: "Metformin", dosis: "1000 mg", schema: "1-0-1", darreichung: "Tbl.", seit: "2015"),
                              Medication(wirkstoff: "Insulin glargin", dosis: "18 IE", schema: "0-0-1", darreichung: "s.c.", seit: "2020")]
        miller.questions = [AskedQuestion(question: "Strahlt der Schmerz irgendwohin aus?", answer: "Jetzt wo Sie fragen, in den linken Arm. Ich dachte, ich hab blöd gelegen.")]
        miller.status = .evaluated
        miller.serverCode = "4821"
        miller.submitted = miller.created.addingTimeInterval(1_800)
        miller.evaluation = Evaluation(
            score: 62, verdict: "Mit Korrekturen abzeichnen",
            diagnosis: .init(expected: "Akutes Koronarsyndrom", named: true, comment: "Richtige Verdachtsdiagnose. Die Dringlichkeit fehlt: EKG innerhalb von 10 Minuten, nicht „im Verlauf“."),
            follow_up: [
                .init(question: "Kam der Schmerz schlagartig, reißend, mit Ausstrahlung in den Rücken?", why: "Aortendissektion ausschließen, bevor antikoaguliert wird.", source: "Rogers AM et al. Circulation 2011;123:2213-2218 (ADD-RS)"),
                .init(question: "Hatten Sie kürzlich eine Operation, eine lange Reise oder ein geschwollenes Bein?", why: "Wells-Kriterien für Lungenembolie.", source: "Wells PS et al. Thromb Haemost 2000;83:416-420"),
                .init(question: "Nehmen Sie etwas gegen Sodbrennen aus der Apotheke?", why: "Er zählt das Antazidum nicht als Medikament; erklärt seine eigene Theorie „Magen“.", source: "Fallakte"),
            ],
            plan_gaps: [.init(ask: "Hochsensitives Troponin mit 0h/1h-Algorithmus", cite: "Byrne RA et al. 2023 ESC Guidelines ACS. Eur Heart J 2023;44:3720-3826")],
            teaching_point: "Bei Thoraxschmerz in Ruhe zählt jede Minute: erst EKG, dann weiterfragen.",
            presentationScore: 58,
            presentationFeedback: "Starte mit dem Einzeiler: Alter, Geschlecht, Leitsymptom, Dauer. Dein Prozedere kam erst auf Nachfrage.",
            received: miller.submitted ?? now)

        var clarke = NoteSession(patientLabel: "Frau C., 28 J., Kopfschmerz", templateIDs: ["de-anamnese"])
        clarke.isSample = true
        clarke.problem = .headache
        clarke.hiddenSections = ["tx_redflags"]  // headache parts switched on
        clarke.created = now.addingTimeInterval(-86_400)
        clarke.values = [
            "leitsymptom": "Einseitiger pulsierender Kopfschmerz seit heute früh",
            "ks_aura": "Flimmernde Zickzacklinien ca. 20 min, vollständig rückläufig",
            "ks_akutmedikation": "Ibuprofen ca. 15 Tage/Monat seit 3 Monaten",
            "verhuetung": "Kombinierte Pille seit 6 J.",
            "nikotin": "5 Zigaretten/d",
            "verdacht": "Migräne mit Aura",
        ]
        clarke.redFlags = ["rf_ploetzlich": .absent, "rf_meningismus": .absent, "rf_fokal": .absent, "rf_allgemein": .absent]
        clarke.status = .evaluated
        clarke.serverCode = "1307"
        clarke.submitted = clarke.created.addingTimeInterval(1_500)
        clarke.evaluation = Evaluation(
            score: 81, verdict: "Abzeichnen",
            diagnosis: .init(expected: "Migräne mit Aura (ICHD-3)", named: true, comment: "Diagnose passt. Die Kontraindikation für die kombinierte Pille hast du notiert, aber nicht bewertet."),
            follow_up: [
                .init(question: "Könnten Sie schwanger sein?", why: "Ändert Bildgebung und Medikamentenwahl.", source: "Do TP et al. Neurology 2019;92:134-144 (SNNOOP10)"),
                .init(question: "An wie vielen Tagen im Monat nehmen Sie Schmerzmittel, und seit wann?", why: "Medikamentenübergebrauch: NSAR ≥ 15 Tage/Monat über 3 Monate.", source: "ICHD-3, Cephalalgia 2018;38:1-211"),
            ],
            plan_gaps: [.init(ask: "Kombinierte hormonelle Kontrazeption absetzen, Alternative besprechen", cite: "WHO Medical eligibility criteria, 5th ed. 2015 (Kategorie 4)")],
            teaching_point: "Migräne mit Aura + kombinierte Pille + Rauchen: erhöhtes Schlaganfallrisiko, aktiv ansprechen.",
            presentationScore: 74,
            presentationFeedback: "Klare Struktur und gute Red-Flag-Abklärung. Sag die Gefahr der Pille laut, nicht nur im Bogen.",
            received: clarke.submitted ?? now)

        var doyle = NoteSession(patientLabel: "Herr D., 58 J., Belastungsdruck", templateIDs: ["en-history"])
        doyle.isSample = true
        doyle.created = now.addingTimeInterval(-6 * 3_600)
        doyle.values = ["pc": "Chest tightness on exertion for 3 weeks", "hpc": "On stairs, settles with rest within 5 minutes.", "impression": "Muscle strain?"]
        doyle.status = .evaluated
        doyle.serverCode = "9952"
        doyle.submitted = doyle.created.addingTimeInterval(1_200)
        doyle.evaluation = Evaluation(
            score: 45, verdict: "Redo",
            diagnosis: .init(expected: "New-onset exertional angina", named: false, comment: "Muscle strain ignores the cardiac risk profile: smoker, untreated hypertension, father with MI at 61."),
            follow_up: [
                .init(question: "Do you smoke? How many a day, for how many years?", why: "35 pack-years; key risk factor.", source: "Six AJ et al. Neth Heart J 2008;16:191-196 (HEART score)"),
                .init(question: "Do you actually take your blood pressure tablets every day?", why: "He ran out two weeks ago.", source: "Case file"),
            ],
            plan_gaps: [.init(ask: "12-lead ECG within 10 minutes of first medical contact", cite: "2023 ESC Guidelines ACS")],
            teaching_point: "Exertional chest tightness relieved by rest is angina until proven otherwise.",
            presentationScore: nil, presentationFeedback: nil,
            received: doyle.submitted ?? now)

        return [miller, clarke, doyle]
    }
}
