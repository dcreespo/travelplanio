export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="text-sm text-muted-foreground">&copy; {new Date().getFullYear()} Travelplanio. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
