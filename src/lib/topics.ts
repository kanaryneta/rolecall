// The topic and the hint Claude gives a question, for every prompt that asks
// for them (src/lib/interview.ts and src/lib/practice.ts).

const TOPIC_RULE = `topic: the field of knowledge in one to three words, in Hebrew unless its usual name is English ("מסדי נתונים", "React", "Git"). Broad enough to hold several questions. When one of <topics> fits, use it exactly as written. Questions about the person (background, motivation, teamwork): "שאלות אישיות".`;
const HINT_RULE = "hint: up to 12 words in Hebrew that point in the right direction without giving the answer away or naming the term being asked for. No gender (no masculine or feminine forms).";
export const topicRules = `${TOPIC_RULE}\n- ${HINT_RULE}`;

export const cleanTopic = (topic: string) => topic.trim().slice(0, 60);
export const cleanHint = (hint: string) => hint.trim().slice(0, 300);

export const listTopics = (topics: string[]) => `<topics>\n${[...new Set(topics.filter(Boolean))].join("\n") || "(none yet)"}\n</topics>`;
