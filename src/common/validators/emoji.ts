/**
 * Matches emojis and the pieces they are built from: pictographs, skin tones, flags,
 * keycaps (1️⃣), the emoji variation selector and the zero-width joiner (👩‍💻).
 */
const EMOJI_REGEX =
  /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u{FE0F}\u{20E3}\u{200D}]/u;

export function containsEmoji(value: string): boolean {
  return EMOJI_REGEX.test(value);
}
