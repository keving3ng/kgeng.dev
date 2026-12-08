interface SquashyTextProps {
  text: string
}

/** Letters that squash and tilt (src/lib/living/letters.ts). Screen readers skip them: put the text in the heading's aria-label. */
export default function SquashyText({ text }: SquashyTextProps) {
  return (
    <span aria-hidden="true">
      {text.split(' ').map((word, w) => (
        <span key={w}>
          {w > 0 && ' '}
          <span className="inline-block max-w-full">
            {Array.from(word).map((letter, l) => (
              <span key={l} data-letter="" className="inline-block origin-[50%_88%] cursor-pointer select-none touch-manipulation">{letter}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  )
}
