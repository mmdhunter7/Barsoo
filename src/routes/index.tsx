import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Mail, MapPin, Phone, Printer, Mailbox, X } from "lucide-react";
import logo from "@/assets/barsoo-logo-full.png.asset.json";
import landingCss from "@/landing.css?url";
import { supabase } from '@/integrations/supabase/client';

const TITLE = "مهندسی برسو | مدیریت هوشمند حمل‌ونقل کارکنان";
const DESC = "برسو؛ سامانه هوشمند ایاب‌وذهاب کارکنان: چینش هوشمند سرویس صبح و عصر، مسیریابی روی نقشه، مدیریت رانندگان، ماموریت‌ها و پیامک.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "theme-color", content: "#00B4AA" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "stylesheet", href: landingCss }],
  }),
  component: Landing,
});

const CONTACT = {
  phone: "021-87700877",
  phoneHref: "tel:+982187700877",
  fax: "021-87700877 (666)",
  email: "info@barsoo.com",
  postal: "1917733931",
  address: "تهران، خیابان نلسون ماندلا (جردن)، خیابان بابک مرکزی، بن‌بست سوم، پلاک ۵",
};

function ContactList({ className }: { className?: string }) {
  return (
    <ul className={className ? `contact-list ${className}` : "contact-list"}>
      <li><Phone aria-hidden /><span><small>تلفن</small><a href={CONTACT.phoneHref} dir="ltr">{CONTACT.phone}</a></span></li>
      <li><Printer aria-hidden /><span><small>فکس</small><b dir="ltr">{CONTACT.fax}</b></span></li>
      <li><Mail aria-hidden /><span><small>ایمیل</small><a href={`mailto:${CONTACT.email}`} dir="ltr">{CONTACT.email}</a></span></li>
      <li><Mailbox aria-hidden /><span><small>کدپستی</small><b dir="ltr">{CONTACT.postal}</b></span></li>
      <li className="wide"><MapPin aria-hidden /><span><small>دفتر مرکزی</small><b>{CONTACT.address}</b></span></li>
    </ul>
  );
}

const NAV = [
  ["#home", "صفحه اصلی"],
  ["#system", "سامانه"],
  ["#benefits", "مزایا"],
  ["#process", "نحوه عملکرد"],
  ["#about", "درباره ما"],
  ["#contact", "تماس با ما"],
] as const;

function Landing() {
  const navigate = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState("#home");

  useEffect(() => {
    void supabase.rpc('admin_exists').then(({ data, error }) => {
      if (!error && data === false) void navigate({ to: '/setup', replace: true });
    });
  }, [navigate]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menu]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let tick = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      el.style.setProperty("--progress", `${(max > 0 ? Math.min(window.scrollY / max, 1) : 0) * 100}%`);
      tick = false;
    };
    const onScroll = () => {
      if (!tick) {
        tick = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    const items = Array.from(el.querySelectorAll<HTMLElement>(".reveal"));
    items.forEach((it, i) => it.style.setProperty("--delay", `${(i % 4) * 65}ms`));
    const reveal = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("visible", e.isIntersecting)), { threshold: 0.13, rootMargin: "0px 0px -8% 0px" });
    items.forEach((it) => reveal.observe(it));
    const spy = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setActive(`#${e.target.id}`)), { rootMargin: "-35% 0px -55% 0px" });
    el.querySelectorAll("main section[id]").forEach((s) => spy.observe(s));
    return () => {
      window.removeEventListener("scroll", onScroll);
      reveal.disconnect();
      spy.disconnect();
    };
  }, []);

  return (
    <div className="bz" dir="rtl" ref={root}>
      <div className="ambient ambient-a" />
      <div className="ambient ambient-b" />
      <header className="header">
        <a className="logo" href="#home"><img src={logo.url} alt="لوگوی برسو" /><span>مدیریت هوشمند حمل‌ونقل</span></a>
        <nav>
          {NAV.map(([href, label]) => <a key={href} href={href} className={active === href ? "active" : undefined}>{label}</a>)}
        </nav>
        <div className="header-actions">
          <Link className="login-trigger" to="/login">ورود به سامانه</Link>
          <a className="header-cta" href="#contact"><Phone className="cta-phone" aria-hidden />ارتباط با ما</a>
          <button className="burger" aria-label={menu ? "بستن منو" : "باز کردن منو"} aria-expanded={menu} aria-controls="site-drawer" onClick={() => setMenu((v) => !v)}><i /><i /><i /></button>
        </div>
      </header>

      <div className={menu ? "drawer-backdrop open" : "drawer-backdrop"} onClick={() => setMenu(false)} aria-hidden />
      <aside id="site-drawer" className={menu ? "drawer open" : "drawer"} aria-hidden={!menu} aria-label="منوی سایت">
        <div className="drawer-head">
          <img src={logo.url} alt="لوگوی برسو" />
          <button className="drawer-close" aria-label="بستن منو" onClick={() => setMenu(false)}><X aria-hidden /></button>
        </div>
        <nav className="drawer-nav">
          {NAV.map(([href, label], i) => <a key={href} href={href} className={active === href ? "active" : undefined} onClick={() => setMenu(false)} tabIndex={menu ? 0 : -1}><span>{String(i + 1).padStart(2, "0")}</span>{label}</a>)}
        </nav>
        <Link className="drawer-login" to="/login" tabIndex={menu ? 0 : -1}>ورود به سامانه</Link>
        <ContactList className="compact" />
      </aside>

      <main>
          <section className="hero section" id="home">
            <div className="hero-copy reveal">
              <div className="eyebrow"><span></span> BARSOO SMART MOBILITY</div>
              <p className="overline">راهکار هوشمند مدیریت ناوگان حمل‌ونقل کارکنان</p>
              <h1>هر مسیر،<br /><em>هوشمندتر از قبل</em><br />هر حرکت، منظم‌تر.</h1>
              <p className="lead">با یک نگاه دقیق‌تر به سرویس‌ها، مسیرها و زمان‌بندی‌ها، جابه‌جایی کارکنان را ساده‌تر مدیریت کنید؛ زمان کمتر هدر برود و تصمیم‌ها سریع‌تر گرفته شوند.</p>
              <div className="actions"><a className="btn primary" href="#system">آشنایی با راهکار <span>←</span></a><a className="btn secondary" href="#benefits">مزیت‌های سامانه</a></div>
              <div className="hero-note"><span className="pulse"></span> زمان‌بندی دقیق‌تر؛ هماهنگی بهتر؛ مدیریت یکپارچه</div>
            </div>
            <div className="hero-visual reveal">
              <div className="road-glow"></div>
              <svg className="route-art" viewBox="0 0 620 430" fill="none" aria-hidden="true">
                <path className="road-shadow" d="M30 350 C130 350 105 230 230 230 S360 330 455 230 S500 80 590 75"/>
                <path className="road-line" d="M30 350 C130 350 105 230 230 230 S360 330 455 230 S500 80 590 75"/>
                <path className="road-center" d="M30 350 C130 350 105 230 230 230 S360 330 455 230 S500 80 590 75"/>
                <circle cx="30" cy="350" r="11" className="route-point"/><circle cx="590" cy="75" r="11" className="route-point"/>
              </svg>
              <div className="traveler traveler-one">●</div><div className="traveler traveler-two">●</div>
              <div className="brand-card">
                <div className="brand-card-top"><span>SMART FLEET</span><span className="live"><i></i> ACTIVE</span></div>
                <img src={logo.url} alt="لوگوی برسو" />
                <div className="brand-card-bottom"><b>برسو</b><span>حرکت هوشمند، مدیریت مطمئن</span></div>
              </div>
              <div className="route-card"><div className="route-icon">⌁</div><div><b>مدیریت یکپارچه مسیرها</b><small>هماهنگی بهتر سرویس‌ها و زمان حرکت</small></div><span className="route-live">SMART</span></div>
              <div className="orbit orbit-one"></div><div className="orbit orbit-two"></div>
            </div>
            <div className="hero-bottom"><span>SMART FLEET MANAGEMENT</span><span>01 / 04</span></div>
          </section>
      
          <section className="intro section reveal" id="system">
            <div className="section-tag">01 — راهکار برسو</div>
            <div className="intro-grid">
              <h2>از برنامه‌ریزی سرویس‌ها<br />تا <em>مدیریت هوشمند سفر.</em></h2>
              <div><p>راهکار برسو برای سامان‌دهی فرآیند جابه‌جایی کارکنان طراحی شده است؛ از برنامه‌ریزی سرویس و مسیر تا پایش عملکرد و دسترسی سریع‌تر به اطلاعات موردنیاز مدیران.</p><a className="text-link" href="#process">مشاهده نحوه عملکرد <span>←</span></a></div>
            </div>
            <div className="feature-strip"><div><strong>01</strong><span>برنامه‌ریزی سرویس‌ها</span></div><div><strong>02</strong><span>مدیریت مسیر و زمان</span></div><div><strong>03</strong><span>پایش و گزارش‌گیری</span></div></div>
          </section>
      
      
      
      
          <section className="benefits section" id="benefits">
            <div className="section-tag reveal">02 — ارزش‌های کلیدی</div>
            <div className="section-heading reveal"><h2>حرکت روان‌تر،<br /><em>مدیریت هوشمندتر.</em></h2><p>فناوری در خدمت زمان، نظم و بهره‌وری ناوگان.</p></div>
            <div className="cards">
              <article className="benefit-card card-mint reveal"><div className="card-top"><span>01 / TIME</span><b>◷</b></div><div><h3>صرفه‌جویی در زمان</h3><p>برنامه‌ریزی منظم‌تر سرویس‌ها و هماهنگی بهتر زمان حرکت، برای کاهش انتظار و اتلاف زمان.</p></div><div className="card-watermark">01</div></article>
              <article className="benefit-card card-teal reveal"><div className="card-top"><span>02 / CONTROL</span><b>⌖</b></div><div><h3>مدیریت یکپارچه ناوگان</h3><p>دسترسی متمرکز به اطلاعات سرویس‌ها، مسیرها و وضعیت جابه‌جایی برای تصمیم‌گیری سریع‌تر و دقیق‌تر.</p></div><div className="card-watermark">02</div></article>
              <article className="benefit-card card-dark reveal"><div className="card-top"><span>03 / SMART</span><b>✳</b></div><div><h3>هوشمندسازی سرویس‌ها</h3><p>استفاده از داده‌ها برای نظم‌دهی بهتر عملیات حمل‌ونقل و بهبود مستمر فرآیندهای اجرایی.</p></div><div className="card-watermark">03</div></article>
            </div>
          </section>
      
          <section className="process section reveal" id="process">
            <div className="section-tag">03 — جریان کار</div><div className="process-head"><h2>یک مسیر روشن<br /><em>برای هر جابه‌جایی.</em></h2><p>اطلاعات منظم، هماهنگی بهتر و دید مدیریتی شفاف‌تر.</p></div>
            <div className="steps"><div className="step"><b>۱</b><h3>ثبت و برنامه‌ریزی</h3><p>تعریف سرویس‌ها، مسیرها و زمان‌بندی متناسب با نیاز مجموعه.</p></div><div className="step"><b>۲</b><h3>هماهنگی و اجرا</h3><p>سامان‌دهی عملیات روزانه و دسترسی به اطلاعات موردنیاز ناوگان.</p></div><div className="step"><b>۳</b><h3>پایش و بهبود</h3><p>بررسی عملکرد و استفاده از گزارش‌ها برای تصمیم‌گیری بهتر.</p></div></div>
          </section>
      
          <section className="about section" id="about">
            <div className="about-visual reveal">
              <div className="about-logo-frame"><img src={logo.url} alt="لوگوی شرکت مهندسی برسو" /></div>
              <span className="about-stamp">ENGINEERING<br />EXCELLENCE</span>
              <div className="about-years"><strong>۱۳۷۲</strong><span>سال آغاز فعالیت</span></div>
            </div>
            <div className="about-copy reveal">
              <div className="section-tag">ABOUT BARSOO — 04</div>
              <h2>مهندسی، تجربه<br /><em>و نگاه یکپارچه به پروژه‌ها.</em></h2>
              <p>شرکت مهندسی برسو از سال ۱۳۷۲ فعالیت خود را با ارائه خدمات مهندسی و مشاوره‌ای برای پروژه‌های صنعتی آغاز کرده است. حوزه‌های کاری معرفی‌شده برای این شرکت، صنایعی مانند معدن، آهن و فولاد، زغال‌سنگ، روی و سرب را در بر می‌گیرد.</p>
              <p>دامنه خدمات برسو شامل مطالعات امکان‌سنجی فنی و اقتصادی، مهندسی تأمین، طراحی ساختمان‌ها و زیرساخت‌ها، اجرای پروژه‌های کلید‌در‌دست و EPC، بازرسی، نظارت و مدیریت پروژه است.</p>
              <div className="about-tags"><span>مشاوره و مهندسی</span><span>طراحی و اجرا</span><span>مدیریت پروژه</span></div>
              <a className="text-link" href="https://barsoo.com" target="_blank" rel="noopener">وب‌سایت رسمی برسو <span>↗</span></a>
              <small className="about-source">متن بر اساس اطلاعات معرفی عمومی شرکت و پروفایل حرفه‌ای آن تنظیم شده است.</small>
            </div>
          </section>

          <section className="contact section reveal" id="contact"><div><span>BARSOO SMART TRANSPORT</span><h2>مدیریت بهتر حرکت،<br /><em>از همین‌جا آغاز می‌شود.</em></h2><p>برسو؛ همراه شما در هوشمندسازی حمل‌ونقل کارکنان.</p><ContactList /><div className="contact-links"><a className="contact-social website" href="https://barsoo.com" target="_blank" rel="noopener" aria-label="وب‌سایت برسو"><span>↗</span><small>وب‌سایت</small></a><a className="contact-social linkedin" href="https://www.linkedin.com/company/barsoo-engineering-co/" target="_blank" rel="noopener" aria-label="لینکدین برسو"><span>in</span><small>LinkedIn</small></a><a className="contact-social phone" href="tel:+982187700877" aria-label="تماس تلفنی"><span><Phone size={24} strokeWidth={2.4} /></span><small>تماس با ما</small></a></div></div><Link className="btn light" to="/login">ورود به سامانه</Link></section>
        </main>

      <footer>
        <div className="footer-brand"><img src={logo.url} alt="لوگوی برسو" /><span>شرکت مهندسی برسو · از ۱۳۷۲</span></div>
        <div className="footer-info">
          <span>{CONTACT.address} · کدپستی <b dir="ltr">{CONTACT.postal}</b></span>
          <span>تلفن <a href={CONTACT.phoneHref} dir="ltr">{CONTACT.phone}</a> · فکس <b dir="ltr">{CONTACT.fax}</b> · <a href={`mailto:${CONTACT.email}`} dir="ltr">{CONTACT.email}</a></span>
        </div>
        <a href="#home">بازگشت به بالا ↑</a>
      </footer>
    </div>
  );
}
