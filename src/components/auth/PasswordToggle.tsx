import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PasswordToggleProps {
  visible: boolean;
  onToggle: () => void;
  /** Names the field for assistive tech ("password", "confirm password"). */
  label?: string;
}

export function PasswordToggle({ visible, onToggle, label = "password" }: PasswordToggleProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onToggle}
      className="text-muted-foreground absolute top-1/2 right-1 size-8 -translate-y-1/2"
      aria-label={`${visible ? "Hide" : "Show"} ${label}`}
    >
      {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </Button>
  );
}
