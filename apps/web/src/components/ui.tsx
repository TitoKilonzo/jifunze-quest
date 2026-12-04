import { useNavigate } from "react-router-dom";

export {
  Button,
  Card,
  CardHead,
  ComingSoon,
  EmptyNote,
  ErrorNote,
  Field,
  Loading,
  Pagination,
  SelectField,
  Title,
} from "@jq/ui";

export function BackButton({
  fallbackTo = "/home",
  label = "Back",
  className = "",
}: {
  fallbackTo?: string;
  label?: string;
  className?: string;
}) {
  const navigate = useNavigate();

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(fallbackTo);
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      className={`inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-ink bg-surface px-4 font-semibold text-ink hover:bg-glacier-soft ${className}`.trim()}
    >
      <span aria-hidden="true">←</span>
      <span>{label}</span>
    </button>
  );
}
