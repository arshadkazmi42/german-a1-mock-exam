// Prompt builders for each Goethe A1 (Start Deutsch 1) module.
// Every prompt demands strict JSON only — no prose, no code fence.

const COMMON_RULES = `
Strict requirements:
- All German must be CEFR A1 level only. Vocabulary and grammar must match Start Deutsch 1.
- Vary topics, names, places, numbers each run. Use a mix of typical A1 topics: family, hobbies, shopping, food, travel, work, school, weather, daily routine, health.
- Output MUST be a single JSON object that exactly matches the schema below. No markdown, no commentary, no code fences.
- Distractors in multiple-choice items must be plausible but unambiguous. Exactly one option is correct.
- For richtig/falsch items, the answer must be unambiguously derivable from the text.
`;

function listeningPrompt() {
  const seed = Math.random().toString(36).slice(2, 10);
  return `You are an exam author for the Goethe-Zertifikat A1: Start Deutsch 1.
Generate one complete Hören (listening) module.

${COMMON_RULES}

Random seed for variety: ${seed}

Schema:
{
  "teil1": [   // exactly 6 items — short dialogues, multiple choice (a/b/c)
    {
      "context": "<short German setting, e.g. 'Im Supermarkt'>",
      "dialogue": [
        { "speaker": "A", "text": "<A1 German>" },
        { "speaker": "B", "text": "<A1 German>" }
      ],
      "question": "<German question about the dialogue>",
      "options": [
        { "key": "a", "label": "<A1 German option>" },
        { "key": "b", "label": "<A1 German option>" },
        { "key": "c", "label": "<A1 German option>" }
      ],
      "answer": "a|b|c"
    }
  ],
  "teil2": [   // exactly 4 items — public announcements, richtig/falsch, played ONCE
    {
      "context": "<e.g. 'Durchsage am Bahnhof'>",
      "announcement": "<2-3 short A1 German sentences>",
      "statement": "<German statement to evaluate>",
      "answer": "richtig|falsch"
    }
  ],
  "teil3": [   // exactly 5 items — short phone messages / voicemails, MC
    {
      "context": "<e.g. 'Nachricht auf dem Anrufbeantworter'>",
      "message": "<3-5 short A1 German sentences>",
      "question": "<German question>",
      "options": [
        { "key": "a", "label": "<A1 German option>" },
        { "key": "b", "label": "<A1 German option>" },
        { "key": "c", "label": "<A1 German option>" }
      ],
      "answer": "a|b|c"
    }
  ]
}

Output ONLY the JSON object.`;
}

function readingPrompt() {
  const seed = Math.random().toString(36).slice(2, 10);
  return `You are an exam author for the Goethe-Zertifikat A1: Start Deutsch 1.
Generate one complete Lesen (reading) module.

${COMMON_RULES}

Random seed for variety: ${seed}

Schema:
{
  "teil1": {   // 2 short texts (emails / notes), 5 richtig/falsch statements total
    "texts": [
      { "title": "<short German title>", "body": "<A1 German email or note, 4-6 sentences>" },
      { "title": "<short German title>", "body": "<A1 German email or note, 4-6 sentences>" }
    ],
    "items": [   // exactly 5
      { "text_index": 0|1, "statement": "<German statement>", "answer": "richtig|falsch" }
    ]
  },
  "teil2": {   // 5 items — small ads/web snippets, choose between two options (a/b)
    "items": [   // exactly 5
      {
        "task": "<German task: what is the user looking for>",
        "options": [
          { "key": "a", "label": "<short German ad text>" },
          { "key": "b", "label": "<short German ad text>" }
        ],
        "answer": "a|b"
      }
    ]
  },
  "teil3": {   // 5 items — public notices/signs, richtig/falsch
    "items": [   // exactly 5
      {
        "context": "<where the sign is, in German>",
        "notice": "<short German notice, 1-3 sentences>",
        "statement": "<German statement>",
        "answer": "richtig|falsch"
      }
    ]
  }
}

Output ONLY the JSON object.`;
}

function writingPrompt() {
  const seed = Math.random().toString(36).slice(2, 10);
  return `You are an exam author for the Goethe-Zertifikat A1: Start Deutsch 1.
Generate one complete Schreiben (writing) module.

${COMMON_RULES}
- Teil 1 must be a realistic A1 form (Anmeldeformular) with EXACTLY 5 missing fields the candidate has to fill in.
- Teil 2 must require a short message (~30 words) covering exactly 3 specified content points.

Random seed for variety: ${seed}

Schema:
{
  "teil1": {
    "context": "<German description of the form context, e.g. 'Anmeldung für einen Deutschkurs'>",
    "persona": "<short German description of the person whose form must be filled, including all facts the candidate needs (name, address, phone, etc.)>",
    "form_title": "<German title>",
    "fields": [   // 8-12 fields total. Mark prefilled ones with given value; mark 5 of them as blank for candidate to fill.
      { "label": "<German field label>", "blank": true|false, "given": "<value if blank=false, else empty string>", "expected": "<correct value derivable from persona, only meaningful when blank=true>" }
    ]
  },
  "teil2": {
    "situation": "<2-4 A1 German sentences setting up the writing task>",
    "recipient": "<who to write to, in German>",
    "points": [   // exactly 3
      "<German content point 1>",
      "<German content point 2>",
      "<German content point 3>"
    ],
    "min_words": 30
  }
}

Output ONLY the JSON object.`;
}

function speakingPrompt() {
  const seed = Math.random().toString(36).slice(2, 10);
  return `You are an exam author for the Goethe-Zertifikat A1: Start Deutsch 1.
Generate one complete Sprechen (speaking) module.

${COMMON_RULES}

Random seed for variety: ${seed}

Schema:
{
  "teil1": {
    // Sich vorstellen: candidate gives 7 facts about themselves.
    "instruction_de": "Stellen Sie sich vor. Sprechen Sie über die folgenden Punkte.",
    "prompts": [
      "Name", "Alter", "Land", "Wohnort", "Sprachen", "Beruf", "Hobby"
    ],
    "follow_up": {
      "instruction_de": "Buchstabieren Sie ein Wort und nennen Sie eine Zahl.",
      "spell_word": "<a short A1 German word the candidate must spell out loud>",
      "say_number": <a number between 20 and 200>
    }
  },
  "teil2": {
    // Um Informationen bitten / Informationen geben.
    // Candidate draws a card with a Thema and a Stichwort and must form a question or sentence.
    "thema": "<A1 topic in German, e.g. 'Einkaufen' / 'Freizeit' / 'Wohnen'>",
    "cards": [   // exactly 4 keyword cards on this Thema
      { "stichwort": "<single A1 German keyword>" }
    ]
  },
  "teil3": {
    // Bitten formulieren und darauf reagieren.
    // Candidate draws a card showing a situation/object and must formulate a polite request.
    "thema": "<A1 situation theme in German, e.g. 'Im Klassenzimmer' / 'Zu Hause'>",
    "cards": [   // exactly 4 picture-equivalent cards (described in German)
      { "bild_beschreibung": "<short German description of the implied object/action>" }
    ]
  }
}

Output ONLY the JSON object.`;
}

function evaluateWritingPrompt(payload) {
  return `You are a strict Goethe-Zertifikat A1 (Start Deutsch 1) examiner. Grade the candidate's Schreiben performance.

The exam was:
${JSON.stringify(payload.exam, null, 2)}

The candidate's answers:
${JSON.stringify(payload.answers, null, 2)}

Apply the official Goethe A1 Schreiben rubric:
- Teil 1 (Formular): each correctly filled blank = 1 point; max 5.
- Teil 2 (Mitteilung): grade on
    a) Inhalt — were all 3 content points covered? (0 / 0.5 / 1 each, total 3)
    b) Kommunikative Gestaltung — anrede, gruss, lesbarkeit (0 / 0.5 / 1, total 1; doubled to 2 in real exam)
  Total Teil 2 max = 5.
- Be strict. Do not reward content that is missing, off-topic, or below 25 words.
- For Teil 1 'expected' field is the correct value; minor capitalisation/spacing variants are acceptable but spelling must match.

Output ONLY this JSON, no prose:
{
  "teil1": {
    "max": 5,
    "score": <number>,
    "items": [ { "label": "<field label>", "expected": "<>", "given": "<>", "correct": true|false } ]
  },
  "teil2": {
    "max": 5,
    "score": <number>,
    "inhalt": { "max": 3, "score": <number>, "notes_de": "<short German feedback>" },
    "form": { "max": 2, "score": <number>, "notes_de": "<short German feedback>" }
  },
  "total": { "max": 10, "score": <number> }
}`;
}

function evaluateSpeakingPrompt(payload) {
  return `You are a strict Goethe-Zertifikat A1 (Start Deutsch 1) examiner. Grade the candidate's Sprechen performance based on speech-to-text transcripts.

Be aware that transcripts may contain ASR errors; reward clearly intended A1 content even with minor transcription noise, but penalise missing content, non-German, or off-topic answers.

The exam was:
${JSON.stringify(payload.exam, null, 2)}

The candidate's transcripts (one per task):
${JSON.stringify(payload.answers, null, 2)}

Apply the official Goethe A1 Sprechen rubric:
- Teil 1 Sich vorstellen: 3 points max. Plus follow-up: spell + number = 1 point each (2 total). Teil 1 total max = 5.
- Teil 2 Informationen erfragen / geben: 4 cards x 1.5 points = 6 points (in original exam). Use 6 max.
- Teil 3 Bitten formulieren / reagieren: 4 cards x 1.5 points = 6 points. Use 6 max.

Output ONLY this JSON:
{
  "teil1": {
    "max": 5,
    "score": <number>,
    "vorstellung": { "max": 3, "score": <number>, "notes_de": "<>" },
    "buchstabieren": { "max": 1, "score": <number>, "notes_de": "<>" },
    "zahl": { "max": 1, "score": <number>, "notes_de": "<>" }
  },
  "teil2": {
    "max": 6,
    "score": <number>,
    "items": [ { "stichwort": "<>", "score": <number>, "max": 1.5, "notes_de": "<>" } ]
  },
  "teil3": {
    "max": 6,
    "score": <number>,
    "items": [ { "bild_beschreibung": "<>", "score": <number>, "max": 1.5, "notes_de": "<>" } ]
  },
  "total": { "max": 17, "score": <number> }
}`;
}

module.exports = {
  listeningPrompt,
  readingPrompt,
  writingPrompt,
  speakingPrompt,
  evaluateWritingPrompt,
  evaluateSpeakingPrompt,
};
