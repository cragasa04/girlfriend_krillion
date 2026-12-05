// The only prompt bank used by the game. Edit this file to change the seven prompts.
// Every non-empty answer is accepted. Only prompts with a `tier` and `score` award points.
const fixedPrompt = (id, text, tier = null, score, quip, untimed) => ({
  id,
  text,
  tier,
  ...(score === undefined ? {} : { score }),
  ...(quip === undefined ? {} : { quip }),
  ...(untimed ? { untimed: true } : {}),
});

export const PROMPTS = [
  fixedPrompt("p1", "Name a word containing all five vowels exactly once"),
  fixedPrompt("p2", "Name an animal scientifically classified as a monotreme"),
  fixedPrompt("p3", "Name a mammal native to Madagascar"),
  fixedPrompt(
    "p4",
    "Name a capital city that shares its first and last letter",
  ),
  fixedPrompt("p5", "Name a Shakespearean play in which nobody dies"),
  fixedPrompt("p6", "Name something you would bring on a first date"),
  fixedPrompt(
    "p7",
    "Can I be your girlfriend?",
    "krillion",
    700,
    "you might be a loser, but at least now you're my girlfriend.",
    true,
  ),
];
