import { Button } from "@/components/ui";
import { signOut } from "@/lib/actions";

/** Sign-out button. Works without JavaScript, as a plain form. */
export function SignOutButton() {
  return (
    <form action={signOut}>
      <Button type="submit" variant="secondary" tone="neutral" size="sm">
        Sign out
      </Button>
    </form>
  );
}
