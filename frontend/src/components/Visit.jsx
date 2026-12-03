import { AtSign, Camera, Clock, Mail, MapPin, Music2, Play, Share2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

const MAP_HREF = 'https://www.google.com/maps/search/?api=1&query=Taghazout%2C+Morocco';

const SOCIAL = [
  { href: 'https://instagram.com/ziggizsurfco', Icon: Camera },
  { href: 'https://x.com/ziggizsurfco', Icon: AtSign },
  { href: 'https://youtube.com/@ziggizsurfco', Icon: Play },
  { href: 'https://tiktok.com/@ziggizsurfco', Icon: Music2 },
];

function ContactItem({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full border border-coral/25 bg-coral/5 text-coral">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="u-label">{label}</p>
        <div className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink">{children}</div>
      </div>
    </div>
  );
}

export default function Visit() {
  const { t } = useI18n();
  const v = t.place.visit;
  const f = t.place.footer;

  return (
    <section id="visit" aria-labelledby="visit-title" className="border-y border-hairline bg-white">
      <div className="wrap py-10 sm:py-12 lg:py-14">
        <h2 id="visit-title" className="sr-only">
          {v.title}
        </h2>

        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          <ContactItem icon={MapPin} label={f.visitLabel}>
            <a
              href={MAP_HREF}
              target="_blank"
              rel="noopener noreferrer"
              className="link-draw inline-block"
            >
              {v.addressLine1}
              <br />
              {v.addressLine2}
            </a>
            <a
              href={MAP_HREF}
              target="_blank"
              rel="noopener noreferrer"
              className="arrow-link mt-2 !text-xs"
            >
              {v.directions}
              <span aria-hidden="true">&rarr;</span>
            </a>
          </ContactItem>

          <ContactItem icon={Mail} label={f.writeLabel}>
            <a href="mailto:crew@ziggiz.com" className="link-draw inline-block">
              crew@ziggiz.com
            </a>
            <p className="mt-1 text-[0.8125rem] text-ink-soft">{v.lessons}</p>
          </ContactItem>

          <ContactItem icon={Clock} label={v.hoursLabel}>
            <p>
              {v.checkin}
              <br />
              {v.checkout}
            </p>
          </ContactItem>

          <ContactItem icon={Share2} label={f.followLabel}>
            <div className="flex flex-wrap gap-2">
              {SOCIAL.map(({ href, Icon }, i) => {
                const name = t.footer.social[i];
                return (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={name}
                    title={name}
                    className="grid size-9 place-items-center rounded-full border border-hairline text-ink transition-colors hover:border-ink hover:bg-ink hover:text-foam"
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          </ContactItem>
        </div>
      </div>
    </section>
  );
}
