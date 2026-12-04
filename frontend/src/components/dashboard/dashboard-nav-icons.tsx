import {
  BookOpen,
  FileText,
  FolderTree,
  Globe,
  LayoutDashboard,
  MapPinned,
  Newspaper,
  Users,
  type LucideProps,
} from "lucide-react";

type DashboardNavIconProps = LucideProps & {
  /** Stable navigation item id from dashboard-nav-config. */
  id: string;
};

/**
 * Renders the icon for a configured dashboard destination. Keeping this as a
 * stable module-scope component avoids creating a component during render.
 */
export function DashboardNavIcon({ id, ...props }: DashboardNavIconProps) {
  switch (id) {
    case "records":
      return <FileText {...props} />;
    case "categories":
      return <FolderTree {...props} />;
    case "research":
      return <BookOpen {...props} />;
    case "map":
      return <MapPinned {...props} />;
    case "news":
      return <Newspaper {...props} />;
    case "site-pages":
    case "about-page":
      return <Globe {...props} />;
    case "users":
      return <Users {...props} />;
    default:
      return <LayoutDashboard {...props} />;
  }
}
