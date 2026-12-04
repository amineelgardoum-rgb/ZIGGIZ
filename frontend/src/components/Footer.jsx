import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { goTo } from '../hooks/useLenis';
import Logo from './Logo';
import Visit from './Visit';
import { FadeRise, WordsRise } from './RevealText';

const NAV_IDS = ['visit', 'retreats', 'trips', 'house'];
const PAYMENTS = ['Visa', 'Mastercard', 'YouCan Pay', 'Cash'];

export default function Footer() {
  const { t } = useI18n();
  const close = t.place.close;
  const f = t.place.footer;

  return (
    <footer id="contact">
      <section className="bg-coral text-foam">
        <div className="wrap pb-14 pt-16 sm:pt-20 lg:pb-16 lg:pt-24">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
            <WordsRise
              id="closing-cta"
              text={close.title}
              as="h2"
              className="type-h2 text-foam lg:col-span-7"
            />
            <div className="lg:col-span-5 lg:pt-2">
              <FadeRise className="text-[1.0625rem] leading-relaxed text-foam/85" delay={0.15}>
                {close.line}
              </FadeRise>
              <Link to="/reservation" className="btn btn-light mt-6">
                {close.cta}
                <span aria-hidden="true" className="btn-arrow">
                  &rarr;
                </span>
              </Link>
            </div>
          </div>

          <FadeRise
            as="p"
            aria-hidden="true"
            className="name-moment mt-10 select-none text-foam lg:mt-14"
            y={36}
            duration={1}
          >
            {close.name}
          </FadeRise>
        </div>
      </section>

      <Visit />

      <div className="bg-sand">
        <div className="wrap py-10 sm:py-12">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
            <div className="max-w-xs">
              <Logo light={false} />
              <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                Taghazout · Agadir · Atlantic Morocco
              </p>
            </div>

            <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2.5 text-sm">
              {NAV_IDS.map((id) => (
                <a
                  key={id}
                  href={`#${id}`}
                  onClick={goTo(id)}
                  className="link-draw text-ink-soft hover:text-ink"
                >
                  {t.nav[id]}
                </a>
              ))}
              <Link to="/reservation" className="link-draw font-medium text-ink hover:text-coral">
                {t.nav.book}
              </Link>
            </nav>

            <div>
              <p className="u-label">{f.paymentsLabel}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {PAYMENTS.map((payment) => (
                  <span
                    key={payment}
                    className="rounded-md border border-hairline bg-white px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-ink-soft"
                  >
                    {payment}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-hairline pt-5 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between">
            <p>{f.rights}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <p>{f.credits}</p>
              <a href="#top" onClick={goTo('top')} className="link-draw hover:text-ink">
                {t.footer.backToTop}
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
