import './globals.css';
export const metadata = {
  title: 'Noxvigia | Gestão de comunidade',
  description: 'Painel privado de moderação de comunidade'
};
export default function RootLayout({
  children
}) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
