export default function BareLayout({ children }: { children: React.ReactNode }) {
  return <div className="h-screen w-full overflow-hidden bg-pixo-bg">{children}</div>;
}
