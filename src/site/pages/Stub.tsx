import { Header, Page } from '../Layout';

/** Temporary page. Each one is replaced in the next steps. */
export default function Stub({ title }: { title: string }) {
  return (
    <Page>
      <section className="cy-hero">
        <Header />
        <div className="cy-herobody" style={{ paddingBottom: 120 }}>
          <span className="cy-eyebrow">COMING NEXT</span>
          <h1 className="cy-h1" style={{ fontSize: 'clamp(36px,5vw,64px)' }}>{title}</h1>
        </div>
      </section>
    </Page>
  );
}