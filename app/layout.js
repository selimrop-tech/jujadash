import './globals.css';
import Nav from '@/components/Nav';
export const metadata = { title: 'JujaDash — food, groceries, gas & delivery in Juja', description: 'Order from local merchants and get it delivered in Juja.' };
export default function RootLayout({ children }) {
  return (<html lang="en"><body><Nav />{children}
    <footer><div className="wrap">© JujaDash · Juja, Kenya</div></footer></body></html>);
}
