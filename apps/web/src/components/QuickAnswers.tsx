interface QuickAnswersProps {
  answers: string[];
  value: string;
  onChoose: (answer: string) => void;
}

/** Common answers to put in the field below them with one click. */
export const QuickAnswers = ({ answers, value, onChoose }: QuickAnswersProps) => (
  <div className="my-3 flex flex-wrap gap-2">
    {answers.map((answer) => (
      <button
        key={answer}
        type="button"
        aria-pressed={value === answer}
        onClick={() => {
          onChoose(answer);
        }}
        className="min-h-[38px] cursor-pointer rounded-full border-[1.5px] border-line px-3.5 text-sm font-medium hover:border-ink aria-pressed:border-ink aria-pressed:bg-fill"
      >
        {answer}
      </button>
    ))}
  </div>
);
