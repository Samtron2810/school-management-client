import { FaHandPointUp } from "react-icons/fa";

// Shown instead of the list until a group is picked (or a search typed).
export default function PickPrompt({ title, hint, tooShort = false }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="p-4 rounded-full bg-accent-light text-accent mb-4">
        <FaHandPointUp className="text-3xl" />
      </div>
      <h3 className="text-lg font-semibold text-primary mb-1">{title}</h3>
      <p className="text-sm text-slate-gray max-w-md">
        {tooShort ? "Type at least 2 letters to search." : hint}
      </p>
    </div>
  );
}
