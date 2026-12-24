import { Button, SignOutIcon } from "@/components/ui";
import { signOut } from "@/lib/actions";

/** Sign-out button. Works without JavaScript, as a plain form. */
export function SignOutButton() {
  return (
    <form action={signOut}>
      <Button type="submit" variant="tertiary" size="sm">
        <SignOutIcon className="size-4" />
        Sign out
      </Button>
    </form>
  );
}
