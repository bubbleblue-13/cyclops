import App from '../App';
import { Link, RouterProvider, useRoute } from './Router';
import Histories from './pages/Histories';
import Home from './pages/Home';
import Preparation from './pages/Preparation';
import Warning from './pages/Warning';
import './site.css';

function Routes() {
  const { path } = useRoute();
  switch (path) {
    case '/tracker':
      // The live map you already built. A small button leads back to the site.
      return (
        <>
          <App />
          <Link to="/" className="cy-back">← CYCLOPS</Link>
        </>
      );
    case '/warning':
      return <Warning />;
    case '/preparation':
      return <Preparation />;
    case '/histories':
      return <Histories />;
    default:
      return <Home />;
  }
}

export default function Site() {
  return (
    <RouterProvider>
      <Routes />
    </RouterProvider>
  );
}
