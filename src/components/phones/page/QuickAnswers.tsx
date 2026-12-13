import type { QuickAnswer } from '@/lib/phones/format';
import Section from './Section';

/**
 * Short answers to the questions people search for, built only from the
 * spec sheet (quickAnswers() in format.ts). Native disclosure widgets, the
 * first one open; plain content, deliberately without FAQPage markup.
 */
export default function QuickAnswers({ name, answers }: { name: string; answers: QuickAnswer[] }): React.JSX.Element {
  return (
    <Section
      id="questions"
      title="Quick answers"
      intro={`Common questions about the ${name}, answered from the spec sheet above.`}
    >
      <div className="max-w-3xl border-t-2 border-graphite">
        {answers.map((answer, index) => (
          <details key={answer.question} open={index === 0} className="group border-b border-hairline">
            <summary className="flex min-h-14 cursor-pointer list-none items-start justify-between gap-6 py-4 text-lg leading-snug font-semibold text-pretty [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">{answer.question}</span>
              <span
                aria-hidden="true"
                className="mt-0.5 text-xl leading-none text-steel transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="max-w-[65ch] pb-5 text-pretty text-steel">{answer.answer}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
