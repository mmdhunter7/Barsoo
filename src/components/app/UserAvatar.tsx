import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAvatarUrl } from "@/hooks/use-avatar-url";
import { cn } from "@/lib/utils";

export function UserAvatar({ path, name, className }: { path: string | null | undefined; name: string; className?: string }) {
  const url = useAvatarUrl(path);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("");
  return (
    <Avatar className={cn("h-10 w-10 ring-2 ring-primary/20", className)}>
      {url ? <AvatarImage src={url} alt={name} className="object-cover" /> : null}
      <AvatarFallback className="bg-gradient-brand-soft font-bold text-accent-foreground">{initials}</AvatarFallback>
    </Avatar>
  );
}
