import { useState, type FormEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  User,
  Wrench,
  X,
} from "lucide-react";
import { Logo } from "./Logo";
import { LocationSelector } from "./LocationSelector";
import { NotificationsBell } from "./NotificationsBell";
import { Button } from "./Button";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { container } from "@/lib/design-system";

const navLinks = [
  { to: "/groceries", label: "Groceries" },
  { to: "/home-services", label: "Home Services" },
  { to: "/how-it-works", label: "How it Works" },
  { to: "/partner", label: "Partner with Us", guestOnly: true },
] as const;

const iconLink =
  "grid size-10 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-primary";

function NavbarSearchForm({
  value,
  onChange,
  onSubmit,
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit: (event: FormEvent) => void;
  className?: string;
}) {
  return (
    <form
      role="search"
      onSubmit={onSubmit}
      className={`flex h-10 items-center gap-2 rounded-full border border-border/80 bg-surface-low px-3.5 transition-colors focus-within:border-brand focus-within:bg-card ${className ?? ""}`}
    >
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search groceries, services..."
        aria-label="Search groceries and services"
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, signOut, roles } = useAuth();
  const { count } = useCart();
  const isAdmin = roles.includes("admin");
  const visibleLinks = navLinks.filter((link) => !("guestOnly" in link && link.guestOnly && user));

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const mode =
      pathname.startsWith("/home-services") || pathname.startsWith("/provider")
        ? "services"
        : "grocery";
    setOpen(false);
    void navigate({ to: "/search", search: { q: query.trim(), mode } });
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/85 backdrop-blur-xl">
      <div className={`${container} flex h-16 items-center justify-between gap-2 sm:gap-3`}>
        <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-initial">
          <Logo className="shrink-0" />
          <span className="hidden h-6 w-px shrink-0 bg-border sm:block" />
          <LocationSelector className="inline-flex min-w-0" />
        </div>

        <NavbarSearchForm
          value={query}
          onChange={setQuery}
          onSubmit={handleSearch}
          className="hidden min-w-0 flex-1 md:flex md:max-w-sm lg:max-w-[210px] xl:max-w-xs"
        />

        <nav aria-label="Main" className="hidden min-w-0 items-center gap-0.5 lg:flex xl:gap-1">
          {visibleLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground xl:px-3 xl:text-sm"
              activeProps={{ className: "bg-secondary text-foreground" }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {user && (
            <span className="hidden sm:block">
              <NotificationsBell />
            </span>
          )}
          <Link
            to="/cart"
            aria-label="Cart"
            className="relative grid size-10 place-items-center rounded-xl border border-border bg-card text-foreground transition-colors hover:border-brand hover:text-primary"
          >
            <ShoppingCart className="size-5" />
            {count > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                {count}
              </span>
            )}
          </Link>

          {user ? (
            <div className="hidden items-center gap-1 md:flex">
              <Link
                to="/orders"
                aria-label="Orders"
                title="Orders"
                className={iconLink}
                activeProps={{ className: "bg-secondary text-primary" }}
              >
                <Package className="size-5" />
              </Link>
              <Link
                to="/bookings"
                aria-label="Bookings"
                title="Bookings"
                className={iconLink}
                activeProps={{ className: "bg-secondary text-primary" }}
              >
                <Wrench className="size-5" />
              </Link>
              <Link
                to="/account"
                aria-label="Account"
                title="Account"
                className={iconLink}
                activeProps={{ className: "bg-secondary text-primary" }}
              >
                <User className="size-5" />
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  aria-label="Admin panel"
                  title="Admin panel"
                  className={iconLink}
                  activeProps={{ className: "bg-secondary text-primary" }}
                >
                  <ShieldCheck className="size-5" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sign out"
                title="Sign out"
                className="grid size-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:border-brand hover:text-primary"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="hidden md:block">
              <Button size="sm">Login / Sign up</Button>
            </Link>
          )}
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className="grid size-10 place-items-center rounded-xl border border-border bg-card text-foreground lg:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <div className={`${container} pb-2.5 md:hidden`}>
        <NavbarSearchForm value={query} onChange={setQuery} onSubmit={handleSearch} />
      </div>

      {open && (
        <div className="border-t border-border/60 bg-background lg:hidden">
          <div className={`${container} flex flex-col gap-1 py-3`}>
            {visibleLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                activeProps={{ className: "bg-secondary text-foreground" }}
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <div className="flex flex-col gap-1 md:hidden">
                <Link
                  to="/orders"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <Package className="size-4" /> My orders
                </Link>
                <Link
                  to="/bookings"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <Wrench className="size-4" /> My bookings
                </Link>
                <Link
                  to="/account"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <User className="size-4" /> My account
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-2 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <ShieldCheck className="size-4" /> Admin panel
                  </Link>
                )}

                <Button
                  variant="outline"
                  className="mt-2 w-full"
                  onClick={() => {
                    setOpen(false);
                    void signOut();
                  }}
                >
                  <LogOut className="size-4" /> Sign out
                </Button>
              </div>
            ) : (
              <Link to="/login" onClick={() => setOpen(false)} className="mt-2 md:hidden">
                <Button className="w-full">
                  <User className="size-4" /> Login / Sign up
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
