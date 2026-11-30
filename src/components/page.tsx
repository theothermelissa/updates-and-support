import type { ComponentProps, ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { linkify } from "../lib/links.js";

// The frame every page shares: a centered column with the page's title and, optionally,
// links or buttons beside it. A wide page widens on large screens, for content set side by side.
export function PageShell(props: { title: ReactNode; actions?: ReactNode; wide?: boolean; children?: ReactNode }) {
  return (
    <main className={`mx-auto max-w-2xl space-y-6 px-4 py-8 ${props.wide ? "lg:max-w-6xl" : ""}`}>
      <header className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words text-(--brand)">{props.title}</h1>
        {/* As tall as the title's first line, so the actions stay level with it when the title wraps. */}
        {props.actions && <div className="flex h-8 shrink-0 items-center gap-2 text-sm">{props.actions}</div>}
      </header>
      {props.children}
    </main>
  );
}

// A form control with its label stacked above it.
export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Label className="flex-col items-start gap-2 leading-normal">
      {label}
      {children}
    </Label>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}

// Asks on the page rather than with confirm(), which some in-app email browsers suppress.
// The question can hold a choice to make first, such as a group deletion's audience picker;
// disabled keeps Yes from being pressed until it's made.
export function Confirm(props: {
  children: ReactNode;
  yes: string;
  onYes: () => void;
  onCancel: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-lg border bg-muted/50 p-3 text-sm">
      <div className="basis-full">{props.children}</div>
      <Button type="button" variant="destructive" onClick={props.onYes} disabled={props.disabled}>
        {props.yes}
      </Button>
      <Button type="button" variant="outline" onClick={props.onCancel}>
        Cancel
      </Button>
    </div>
  );
}

// An email box whose warning for a malformed address is our own wording, not the browser's,
// which differs between browsers and talks about "@" symbols.
export function EmailInput(props: Omit<ComponentProps<typeof Input>, "type">) {
  return (
    <Input
      {...props}
      type="email"
      onInvalid={(e) => {
        e.currentTarget.setCustomValidity(e.currentTarget.validity.typeMismatch ? "Please enter a valid email address." : "");
        props.onInvalid?.(e);
      }}
      onInput={(e) => {
        e.currentTarget.setCustomValidity("");
        props.onInput?.(e);
      }}
    />
  );
}

// A phone number as the person typed it, as a link that calls it on a phone.
export function PhoneLink({ phone }: { phone: string }) {
  return <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>;
}

// Plain text with its line breaks kept and its web addresses as links.
// Children follow the text on its last line.
export function LinkedText({ text, className, children }: { text: string; className?: string; children?: ReactNode }) {
  return (
    <p className={`break-words whitespace-pre-wrap ${className ?? ""}`}>
      {linkify(text).map((segment, i) =>
        "href" in segment ? (
          <a key={i} href={segment.href} target="_blank" rel="noopener noreferrer">
            {segment.href}
          </a>
        ) : (
          segment.text
        ),
      )}
      {children}
    </p>
  );
}
