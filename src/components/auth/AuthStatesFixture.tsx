import { Lock, LogIn, Mail } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { PasswordToggle } from "@/components/auth/PasswordToggle";
import { ServerError } from "@/components/auth/ServerError";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

// Dev-only fixtures for /dev/kitchen-sink-auth (change auth-ui-cleanup). Static props, no state; never imported by app views.
const noop = () => undefined;

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="gap-0 p-6">
      <p className="text-muted-foreground mb-4 text-xs">{title}</p>
      <div className="space-y-4">{children}</div>
    </Card>
  );
}

export function AuthStatesFixture() {
  return (
    <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-2">
      <Panel title="Fields · default / empty">
        <FormField
          id="ks-email"
          type="email"
          label="Email"
          value=""
          onChange={noop}
          placeholder="you@example.com"
          autoComplete="email"
          icon={<Mail className="size-4" />}
        />
        <FormField
          id="ks-password"
          type="password"
          label="Password"
          value=""
          onChange={noop}
          placeholder="Your password"
          autoComplete="current-password"
          icon={<Lock className="size-4" />}
          endContent={<PasswordToggle visible={false} onToggle={noop} />}
        />
      </Panel>

      <Panel title="Fields · field error (aria-invalid, text + icon)">
        <FormField
          id="ks-email-error"
          type="email"
          label="Email"
          value="not-an-email"
          onChange={noop}
          error="Enter a valid email address"
          icon={<Mail className="size-4" />}
        />
        <FormField
          id="ks-password-error"
          type="password"
          label="Password"
          value=""
          onChange={noop}
          error="Password is required"
          icon={<Lock className="size-4" />}
          endContent={<PasswordToggle visible={false} onToggle={noop} />}
        />
      </Panel>

      <Panel title="Fields · hint, long password, visible toggle">
        <FormField
          id="ks-hint"
          type="text"
          label="Password"
          value="abc"
          onChange={noop}
          icon={<Lock className="size-4" />}
          hint={<p className="text-muted-foreground mt-1 text-xs">3 more characters needed</p>}
          endContent={<PasswordToggle visible={true} onToggle={noop} />}
        />
        <FormField
          id="ks-long"
          type="text"
          label="Password (long value must not run under the eye)"
          value="correct-horse-battery-staple-correct-horse-battery-staple"
          onChange={noop}
          icon={<Lock className="size-4" />}
          endContent={<PasswordToggle visible={true} onToggle={noop} />}
        />
      </Panel>

      <Panel title="Input · disabled">
        <Input disabled value="disabled@example.com" readOnly aria-label="Disabled email" className="pl-3" />
      </Panel>

      <Panel title="Server error (role=alert)">
        <ServerError message="Invalid login credentials" />
      </Panel>

      <Panel title="Submit · default / disabled / loading (pending)">
        <SubmitButton pendingText="Signing in..." icon={<LogIn className="size-4" />}>
          Sign in
        </SubmitButton>
        <Button type="button" disabled className="w-full">
          <span className="flex items-center gap-2">
            <LogIn className="size-4" />
            Sign in
          </span>
        </Button>
        <Button type="button" disabled className="w-full">
          <span className="flex items-center gap-2">
            <Spinner />
            Signing in...
          </span>
        </Button>
      </Panel>
    </div>
  );
}
