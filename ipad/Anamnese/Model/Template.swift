import Foundation

/// Text in several languages. The interface language (Einstellungen) picks which one is shown, so any
/// format can be shown in any language. Adding a language = adding an entry here per text.
struct LText: Hashable {
    var values: [String: String]
    init(_ de: String, _ en: String) { values = ["de": de, "en": en] }
    var value: String { values[AppSettings.shared.language] ?? values["en"] ?? values.values.first ?? "" }
    var isEmpty: Bool { values.values.allSatisfy(\.isEmpty) }
    static let none = LText("", "")
}

/// A note-taking format. A format is a structure (which parts, in which order); its words follow the
/// interface language. The format's part names become the note sections.
struct Template: Identifiable, Hashable {
    let id: String
    let titleL: LText
    let subtitleL: LText
    let symbol: String
    let sections: [TemplateSection]
    var title: String { titleL.value }
    var subtitle: String { subtitleL.value }
}

struct TemplateSection: Identifiable, Hashable {
    let id: String
    let titleL: LText
    let hintL: LText
    let symbol: String
    /// Where this part goes in the web application's review (`review.SECTIONS` keys).
    let serverKey: String
    let fields: [Field]
    var optional = false
    var title: String { titleL.value }
    var hint: String { hintL.value }
}

struct Field: Identifiable, Hashable {
    enum Kind: Hashable { case text, line, number(unit: String), medications, redFlag, packYears, bodyMap }
    let id: String
    let labelL: LText
    var hintL = LText.none
    var kind: Kind = .text
    var groupL: LText? = nil
    var serverKey: String? = nil
    var label: String { labelL.value }
    var hint: String { hintL.value }
    var group: String? { groupL?.value }
}

private func L(_ de: String, _ en: String) -> LText { LText(de, en) }

private func F(_ id: String, _ label: LText, _ hint: LText = .none, _ kind: Field.Kind = .text, group: LText? = nil, server: String? = nil) -> Field {
    Field(id: id, labelL: label, hintL: hint, kind: kind, groupL: group, serverKey: server)
}

/// The general problem the Anamnese starts from. It switches on the optional parts that belong to it;
/// more can be added during the conversation.
enum Leitproblem: String, CaseIterable, Identifiable, Codable {
    case general, chestPain, headache, migraine  // migraine: no longer offered, kept so older notes still open
    var id: Self { self }
    /// The cases on the start page; Headache opens the prepared demo (Emma Clarke).
    static let choices: [Leitproblem] = [.general, .chestPain, .headache]
    var label: String {
        switch self {
        case .general: tr("Allgemein", "General")
        case .chestPain: tr("Thoraxschmerz", "Chest pain")
        case .headache: tr("Kopfschmerz", "Headache")
        case .migraine: tr("Migräne", "Migraine")
        }
    }
    var symbol: String {
        switch self { case .general: "stethoscope"; case .chestPain: "heart"; case .headache: "brain"; case .migraine: "brain.head.profile" }
    }
    var sections: Set<String> {
        switch self { case .general: []; case .chestPain: ["tx_redflags"]; case .headache, .migraine: ["ks", "ks_redflags"] }
    }
}

enum Templates {
    static let all: [Template] = [germanAnamnese, englishHistory]
    static func byID(_ id: String) -> Template? { all.first { $0.id == id } }

    // MARK: Anamnesebogen (Deutschland): structure after the AMBOSS Anamnesebogen.
    private static let allg = L("Allgemein", "General")
    private static let gi = L("Magen / Darm", "Stomach / bowel")
    private static let stuhl = L("Stuhlgang", "Bowel movements")
    private static let mikt = L("Miktion", "Urination")
    private static let atm = L("Atmung", "Breathing")
    private static let hk = L("Herz / Kreislauf", "Heart / circulation")
    private static let fm = L("Frequenz & Menge", "Frequency & amount")

    static let germanAnamnese = Template(
        id: "de-anamnese", titleL: L("Anamnesebogen (Deutschland)", "Anamnesis form (Germany)"),
        subtitleL: L("Standardformat für das Medizinstudium", "Standard format in German medical school"), symbol: "list.bullet.clipboard.fill", sections: [
            TemplateSection(id: "kopf", titleL: L("Kopfdaten", "Patient details"), hintL: L("Wer ist der Patient, wie kam er?", "Who is the patient, how did they come?"), symbol: "person.text.rectangle", serverKey: "complaint", fields: [
                F("name", L("Name / Kürzel", "Name / initials"), .none, .line),
                F("alter", L("Alter", "Age"), .none, .number(unit: "J.")),
                F("geschlecht", L("Geschlecht", "Sex"), .none, .line),
                F("einweisung", L("Art der Einweisung", "Type of admission"), .none, .line),
                F("hausarzt", L("Hausärztlicher Kontakt", "GP contact"), .none, .line),
            ]),
            TemplateSection(id: "aktuell", titleL: L("Aktuelle Anamnese", "Current history"), hintL: L("Aktuelle Beschwerden", "Current complaints"), symbol: "waveform.path.ecg", serverKey: "hpi", fields: [
                F("leitsymptom", L("Leitsymptom", "Main symptom"), L("In einem Satz", "In one sentence"), .line, server: "complaint"),
                F("beschwerden", L("Aktuelle Beschwerden", "Current complaints"),
                  L("Lokalisation, Auslöser, Auftreten, Verlauf, Ausstrahlung, Begleitsymptome, Intensität, Dauer, lindernde oder verschlimmernde Faktoren",
                    "Location, trigger, onset, course, radiation, associated symptoms, intensity, duration, relieving or aggravating factors")),
                F("schmerzkarte", L("Schmerz einzeichnen", "Mark the pain"), L("Lokalisation und Ausstrahlung mit dem Stift", "Location and radiation with the pen"), .bodyMap),
            ]),
            // Kopfschmerz: TUM Klinik für Neurologie, Factsheet Kopfschmerzen (ICHD-3). Optional, switched on in "Teile anpassen".
            TemplateSection(id: "ks", titleL: L("Kopfschmerz", "Headache"), hintL: L("Primär oder sekundär? Die Anamnese entscheidet.", "Primary or secondary? The history decides."), symbol: "brain", serverKey: "hpi", fields: [
                F("ks_lokalisation", L("Lokalisation", "Location"), L("einseitig / beidseitig / orbital", "one-sided / both sides / orbital"), .line),
                F("ks_charakter", L("Charakter", "Character"), L("pulsierend / drückend / bohrend", "throbbing / pressing / boring"), .line),
                F("ks_dauer", L("Attackendauer", "Attack duration"), L("Migräne 4–72 h · Spannungskopfschmerz 30 min–7 d · Cluster 15–180 min", "Migraine 4–72 h · tension-type 30 min–7 d · cluster 15–180 min"), .line),
                F("ks_tage", L("Kopfschmerztage pro Monat", "Headache days per month"), .none, .number(unit: "/Monat")),
                F("ks_begleit", L("Begleitsymptome", "Associated symptoms"), L("Übelkeit, Erbrechen, Licht-/Geräuschempfindlichkeit, autonome Symptome", "Nausea, vomiting, light/noise sensitivity, autonomic symptoms"), .line),
                F("ks_aura", L("Aura", "Aura"), L("Art, Dauer (5–60 min), vollständig rückläufig?", "Type, duration (5–60 min), fully reversible?"), .line),
                F("ks_akutmedikation", L("Akutmedikation: Tage pro Monat", "Acute medication: days per month"), L("Übergebrauch: NSAR ≥ 15 d/Monat, Triptane ≥ 10 d/Monat", "Overuse: NSAIDs ≥ 15 d/month, triptans ≥ 10 d/month"), .line, server: "meds"),
            ], optional: true),
            TemplateSection(id: "ks_redflags", titleL: L("Red Flags Kopfschmerz", "Headache red flags"), hintL: L("Bei Vorliegen: zeitnahe Bildgebung (CT/MRT), ggf. Liquorpunktion", "If present: prompt imaging (CT/MRI), lumbar puncture if needed"), symbol: "exclamationmark.triangle", serverKey: "redflags", fields: [
                F("rf_ploetzlich", L("Plötzlicher Beginn", "Sudden onset"), .none, .redFlag),
                F("rf_intensitaet", L("Ungekannte Intensität", "Never-before intensity"), .none, .redFlag),
                F("rf_aenderung", L("Änderung vorbekannter Kopfschmerzen", "Change in known headaches"), .none, .redFlag),
                F("rf_allgemein", L("Allgemeinsymptome (z. B. Fieber)", "Systemic symptoms (e.g. fever)"), .none, .redFlag),
                F("rf_meningismus", L("Meningismus", "Meningism"), .none, .redFlag),
                F("rf_erbrechen", L("Erbrechen (außer bei sonst typischer Migräne)", "Vomiting (unless otherwise typical migraine)"), .none, .redFlag),
                F("rf_fokal", L("Fokal-neurologische Defizite", "Focal neurological deficits"), .none, .redFlag),
                F("rf_anfaelle", L("Epileptische Anfälle", "Seizures"), .none, .redFlag),
                F("rf_bewusstsein", L("Bewusstseinsstörungen", "Impaired consciousness"), .none, .redFlag),
                F("rf_therapie", L("Therapieresistenz", "Treatment resistance"), .none, .redFlag),
                F("rf_pressen", L("Auftreten bei Belastung, Husten, Niesen, Pressen", "Brought on by exertion, coughing, sneezing, straining"), .none, .redFlag),
            ], optional: true),
            // Thoraxschmerz: red flags after ESC 2023 ACS, ADD-RS (dissection), Wells (PE), ESC 2015 (pericarditis). Optional.
            TemplateSection(id: "tx_redflags", titleL: L("Red Flags Thoraxschmerz", "Chest pain red flags"), hintL: L("Bei Vorliegen: sofort EKG, Oberarzt informieren", "If present: ECG now, inform the senior"), symbol: "bolt.heart", serverKey: "redflags", fields: [
                F("tx_ruhe", L("Ruheschmerz > 20 min", "Pain at rest > 20 min"), .none, .redFlag),
                F("tx_vegetativ", L("Kaltschweißig, Übelkeit, Atemnot", "Sweating, nausea, breathlessness"), .none, .redFlag),
                F("tx_dissektion", L("Plötzlich reißend, Ausstrahlung in den Rücken", "Sudden tearing pain into the back"), .none, .redFlag),
                F("tx_lae", L("OP, lange Reise, Beinschwellung, Hämoptyse", "Surgery, long travel, leg swelling, haemoptysis"), .none, .redFlag),
                F("tx_perikard", L("Atem- oder lageabhängig, Fieber", "Pleuritic or positional, fever"), .none, .redFlag),
                F("tx_synkope", L("Synkope, Herzrasen", "Syncope, palpitations"), .none, .redFlag),
            ], optional: true),
            TemplateSection(id: "eigen", titleL: L("Eigenanamnese", "Past medical history"), hintL: L("Vorerkrankungen, Allergien, Impfungen", "Previous illnesses, allergies, vaccinations"), symbol: "clock.arrow.circlepath", serverKey: "pmh", fields: [
                F("vorerkrankungen", L("Vorerkrankungen & Operationen", "Previous illnesses & operations"), L("Mit Zeitpunkt der Erstdiagnose (ED) bzw. der OP, ggf. behandelnder Facharzt", "With date of first diagnosis or operation, treating specialist if any")),
                F("allergien", L("Allergien / Unverträglichkeiten", "Allergies / intolerances"), L("Immer mit Reaktion", "Always with the reaction"), server: "meds"),
                F("impfstatus", L("Impfstatus / Reiseanamnese", "Vaccinations / travel history")),
            ]),
            TemplateSection(id: "medikamente", titleL: L("Medikamente", "Medication"), hintL: L("Inkl. Nahrungsergänzungsmittel", "Including supplements"), symbol: "pills", serverKey: "meds", fields: [
                F("medikamente", L("Medikamentenplan", "Medication plan"), L("Wirkstoff, Dosis, x-x-x, Darreichung, seit", "Drug, dose, schedule, route, since"), .medications),
            ]),
            TemplateSection(id: "vegetativ", titleL: L("Vegetative Anamnese", "Systems review"), hintL: L("Systematisch von Kopf bis Fuß", "Systematically, head to toe"), symbol: "lungs", serverKey: "ros", fields: [
                F("durst", L("Durst", "Thirst"), .none, .line, group: allg),
                F("appetit", L("Appetit", "Appetite"), .none, .line, group: allg),
                F("ernaehrung", L("Ernährung", "Diet"), .none, .line, group: allg),
                F("aktivitaet", L("Körperliche Aktivität", "Physical activity"), .none, .line, group: allg),
                F("groesse", L("Körpergröße", "Height"), .none, .number(unit: "cm"), group: allg),
                F("gewicht", L("Gewicht", "Weight"), .none, .number(unit: "kg"), group: allg),
                F("gewichtsverlauf", L("Gewichtsverlauf", "Weight change"), .none, .line, group: allg),
                F("fieber", L("Fieber", "Fever"), .none, .line, group: allg),
                F("nachtschweiss", L("Nachtschweiß", "Night sweats"), .none, .line, group: allg),
                F("schlaf", L("Schlaf", "Sleep"), .none, .line, group: allg),
                F("uebelkeit", L("Übelkeit / Erbrechen", "Nausea / vomiting"), .none, .line, group: gi),
                F("sodbrennen", L("Sodbrennen", "Heartburn"), .none, .line, group: gi),
                F("bauchschmerzen", L("Bauchschmerzen", "Abdominal pain"), .none, .line, group: gi),
                F("stuhl_frequenz", L("Frequenz", "Frequency"), .none, .line, group: stuhl),
                F("stuhl_beschaffenheit", L("Beschaffenheit", "Consistency"), .none, .line, group: stuhl),
                F("stuhl_aussehen", L("Aussehen", "Appearance"), .none, .line, group: stuhl),
                F("miktion_frequenz", L("Frequenz", "Frequency"), .none, .line, group: mikt),
                F("miktion_beschwerden", L("Beschwerden", "Complaints"), .none, .line, group: mikt),
                F("kontinenz", L("Kontinenz", "Continence"), .none, .line, group: mikt),
                F("husten", L("Husten", "Cough"), .none, .line, group: atm),
                F("auswurf", L("Auswurf", "Sputum"), .none, .line, group: atm),
                F("dyspnoe", L("Dyspnoe", "Shortness of breath"), .none, .line, group: atm),
                F("belastbarkeit", L("Belastbarkeit", "Exercise tolerance"), .none, .line, group: hk),
                F("thoraxschmerzen", L("Thoraxschmerzen", "Chest pain"), .none, .line, group: hk),
                F("hrst", L("Herzrhythmusstörungen", "Palpitations / arrhythmia"), .none, .line, group: hk),
                F("schwindel", L("Schwindel", "Dizziness"), .none, .line, group: hk),
                F("nykturie", L("Nykturie", "Nocturia"), .none, .line, group: hk),
                F("oedeme", L("Ödeme", "Oedema"), .none, .line, group: hk),
            ]),
            TemplateSection(id: "sexual", titleL: L("Sexualanamnese", "Sexual history"), hintL: L("z. B. Libido, erektile Dysfunktion", "e.g. libido, erectile dysfunction"), symbol: "heart.text.square", serverKey: "ros", fields: [
                F("sexualanamnese", L("Sexualanamnese", "Sexual history")),
            ]),
            TemplateSection(id: "gyn", titleL: L("Gynäkologische Anamnese", "Gynaecological history"), hintL: L("Menstruation, Verhütung, Schwangerschaften", "Menstruation, contraception, pregnancies"), symbol: "figure.dress.line.vertical.figure", serverKey: "pmh", fields: [
                F("menstruation", L("Menstruation", "Menstruation"), L("Beginn, Dauer, Stärke der letzten Monatsblutung, Beschwerden, Zwischenblutungen", "Start, length, heaviness of the last period, complaints, intermenstrual bleeding")),
                F("verhuetung", L("Verhütung (seit)", "Contraception (since)"), .none, .line, server: "meds"),
                F("schwangerschaften", L("Schwangerschaften / Geburten", "Pregnancies / births"), .none, .line),
                F("menarche", L("Menarche / Menopause", "Menarche / menopause"), .none, .line),
            ]),
            TemplateSection(id: "noxen", titleL: L("Genuss- & Suchtmittel", "Smoking, alcohol & drugs"), hintL: L("Nikotin, Alkohol, Drogen", "Nicotine, alcohol, drugs"), symbol: "smoke", serverKey: "noxen", fields: [
                F("nikotin", L("Nikotin", "Nicotine"), fm, .line),
                F("packungen", L("Packungen pro Tag", "Packs per day"), .none, .number(unit: "/d")),
                F("raucherjahre", L("Raucherjahre", "Years smoked"), .none, .number(unit: "J.")),
                F("packyears", L("Pack Years", "Pack years"), L("Packungen/d × Raucherjahre", "Packs/day × years smoked"), .packYears),
                F("alkohol", L("Alkohol", "Alcohol"), fm, .line),
                F("drogen", L("Weitere Drogen", "Other drugs"), .none, .line),
            ]),
            TemplateSection(id: "familie", titleL: L("Familienanamnese", "Family history"), hintL: L("Eltern, Großeltern, Geschwister; ggf. Todesursache und Alter", "Parents, grandparents, siblings; cause and age of death if any"), symbol: "person.3", serverKey: "family", fields: [
                F("familienanamnese", L("Erkrankungen in der Familie", "Illnesses in the family")),
            ]),
            TemplateSection(id: "sozial", titleL: L("Sozialanamnese", "Social history"), hintL: L("Beruf, Wohnen, Versorgung", "Work, home, care"), symbol: "house", serverKey: "social", fields: [
                F("taetigkeit", L("Ausbildung, aktuelle Tätigkeit", "Education, current work"), .none, .line),
                F("familiaer", L("Familiäre Situation", "Family situation"), L("z. B. Wohnsituation, Familienstand", "e.g. living situation, marital status"), .line),
                F("versorgung", L("Häusliche Versorgung", "Care at home"), L("ggf. Pflegegrad, Hilfsmittel", "care level, aids if any"), .line),
                F("belastung", L("Besondere Belastungsfaktoren", "Particular stresses"), L("beruflich/privat, körperlich/seelisch", "work/private, physical/mental"), .line),
                F("verfuegung", L("Patientenverfügung", "Advance directive"), .none, .line),
                F("kontakt", L("Kontaktperson", "Contact person"), L("Name, Verhältnis zum Patienten, Telefon", "Name, relationship, phone"), .line),
            ]),
            TemplateSection(id: "diagnose", titleL: L("Verdachtsdiagnose & Prozedere", "Working diagnosis & plan"), hintL: L("Vermutete Erkrankung, geplante Diagnostik und Therapie", "Suspected condition, planned tests and treatment"), symbol: "stethoscope", serverKey: "assessment", fields: [
                F("verdacht", L("Verdachtsdiagnose", "Working diagnosis"), .none, .line),
                F("dd", L("Differenzialdiagnosen", "Differential diagnoses")),
                F("prozedere", L("Weiteres Prozedere", "Next steps"), L("Diagnostik, Therapie, wen informieren", "Tests, treatment, whom to inform"), server: "plan"),
            ]),
        ])

    // MARK: International (UK/US-style clerking).
    static let englishHistory = Template(
        id: "en-history", titleL: L("Anamnese international (englisches Format)", "History taking (international)"),
        subtitleL: L("Clerking-Format aus UK/USA", "UK/US clerking format"), symbol: "note.text", sections: [
            TemplateSection(id: "details", titleL: L("Patientendaten", "Patient details"), hintL: L("Name, Alter, Geschlecht, Zuweisung", "Name, age, sex, referral"), symbol: "person.text.rectangle", serverKey: "complaint", fields: [
                F("name", L("Name / Kürzel", "Name / initials"), .none, .line),
                F("age", L("Alter", "Age"), .none, .number(unit: "y")),
                F("sex", L("Geschlecht", "Sex"), .none, .line),
            ]),
            TemplateSection(id: "pc", titleL: L("Vorstellungsgrund", "Presenting complaint"), hintL: L("In den Worten des Patienten", "In the patient's words"), symbol: "text.bubble", serverKey: "complaint", fields: [
                F("pc", L("Vorstellungsgrund", "Presenting complaint"), .none, .line),
            ]),
            TemplateSection(id: "hpc", titleL: L("Jetzige Anamnese", "History of presenting complaint"),
                            hintL: L("SOCRATES: Ort, Beginn, Charakter, Ausstrahlung, Begleitsymptome, Zeitverlauf, verstärkende/lindernde Faktoren, Stärke",
                                     "SOCRATES: site, onset, character, radiation, associations, time course, exacerbating/relieving, severity"), symbol: "waveform.path.ecg", serverKey: "hpi", fields: [
                F("hpc", L("Jetzige Anamnese", "History of presenting complaint")),
                F("bodymap", L("Schmerz einzeichnen", "Mark the pain"), L("Lokalisation und Ausstrahlung mit dem Stift", "Location and radiation with the pen"), .bodyMap),
                F("redflags", L("Abgefragte Red Flags", "Red flags asked"), L("Wichtige verneinte Befunde", "Pertinent negatives"), server: "redflags"),
            ]),
            TemplateSection(id: "pmh", titleL: L("Vorerkrankungen", "Past medical history"), hintL: L("Erkrankungen, Operationen, frühere Untersuchungen", "Illnesses, operations, previous tests"), symbol: "clock.arrow.circlepath", serverKey: "pmh", fields: [
                F("pmh", L("Vorerkrankungen & Operationen", "Past medical & surgical history")),
            ]),
            TemplateSection(id: "dh", titleL: L("Medikamente & Allergien", "Drug history & allergies"), hintL: L("Name, Dosis, Häufigkeit, Einnahmetreue; Allergie mit Reaktion", "Name, dose, frequency, adherence; allergy with reaction"), symbol: "pills", serverKey: "meds", fields: [
                F("meds", L("Medikation", "Medication"), .none, .medications),
                F("allergies", L("Allergien (Reaktion)", "Allergies (reaction)"), .none, .line),
            ]),
            TemplateSection(id: "fh", titleL: L("Familienanamnese", "Family history"), hintL: L("Wer, was, in welchem Alter", "Who, what, at what age"), symbol: "person.3", serverKey: "family", fields: [
                F("fh", L("Familienanamnese", "Family history")),
            ]),
            TemplateSection(id: "sh", titleL: L("Sozialanamnese", "Social history"), hintL: L("Rauchen, Alkohol, Drogen, Beruf, Wohnen", "Smoking, alcohol, drugs, job, home"), symbol: "house", serverKey: "social", fields: [
                F("smoking", L("Rauchen", "Smoking"), .none, .line, server: "noxen"),
                F("packs", L("Packungen pro Tag", "Packs per day"), .none, .number(unit: "/d"), server: "noxen"),
                F("years", L("Raucherjahre", "Years smoked"), .none, .number(unit: "y"), server: "noxen"),
                F("packyears", L("Pack Years", "Pack years"), .none, .packYears, server: "noxen"),
                F("alcohol", L("Alkohol (Einheiten/Woche)", "Alcohol (units/week)"), .none, .line, server: "noxen"),
                F("home", L("Wohnen, Beruf, Unterstützung", "Living situation, occupation, support"), .none, .line),
            ]),
            TemplateSection(id: "ros", titleL: L("Systemübersicht", "Systems review"), hintL: L("Herz/Lunge, Magen-Darm, Urogenital, Neuro, Allgemeinsymptome", "Cardiorespiratory, GI, GU, neuro, constitutional"), symbol: "lungs", serverKey: "ros", fields: [
                F("ros", L("Systemübersicht", "Systems review")),
            ]),
            TemplateSection(id: "ice", titleL: L("Vorstellungen, Sorgen, Erwartungen", "Ideas, concerns, expectations"), hintL: L("Die Sicht des Patienten", "The patient's perspective"), symbol: "person.wave.2", serverKey: "ice", fields: [
                F("ice", L("Vorstellungen, Sorgen, Erwartungen", "ICE")),
            ]),
            TemplateSection(id: "plan", titleL: L("Einschätzung & Plan", "Impression & plan"), hintL: L("Arbeitsdiagnose, Differenzialdiagnosen, nächste Schritte", "Working diagnosis, differentials, next steps"), symbol: "stethoscope", serverKey: "assessment", fields: [
                F("impression", L("Arbeitsdiagnose & Differenzialdiagnosen", "Working diagnosis & differentials")),
                F("plan", L("Plan", "Plan"), server: "plan"),
            ]),
        ])
}
