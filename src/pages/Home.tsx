import { ArrowRight, Clock, MapPin, Phone } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Assistant } from "../components/Assistant";
import { GlassCta } from "../components/GlassCta";
import { Reveal } from "../components/Reveal";
import { useStudio } from "../context";
import { assetUrl } from "../lib/config";
import { formatWorkingHours } from "../lib/slots";

export function Home() {
  const { studio } = useStudio();

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-media">
          <img src={assetUrl(studio.slug, studio.heroPhoto)} alt={`Автомобиль в студии ${studio.name}`} />
          <div className="hero-shade" />
          <div className="hero-content">
            <span className="eyebrow">{studio.tagline}</span>
            <h1>{studio.name}</h1>
            <p>{studio.description}</p>
            <GlassCta to={`/s/${studio.slug}/booking`}>Записаться <ArrowRight size={20} weight="bold" /></GlassCta>
          </div>
        </div>
      </section>

      <Reveal>
        <section className="booking-card panel" id="booking">
          <span className="eyebrow">Без регистрации и звонка</span>
          <h2>Запись в студию</h2>
          <p>Выберите услугу, дату и свободное время. Подтверждение — за минуту.</p>
          <Link to={`/s/${studio.slug}/booking`} className="btn primary">
            Выбрать время <ArrowRight size={18} />
          </Link>
        </section>
      </Reveal>

      <Reveal>
        <section className="section">
          <div className="section-head">
            <span className="eyebrow">Услуги</span>
            <h2>Цены видны сразу</h2>
          </div>
          <div className="grid cards">
            {studio.services.slice(0, 4).map((service) => (
              <article className="card" key={service.id}>
                <h3>{service.name}</h3>
                <p>{service.description}</p>
                <div className="card-foot"><strong>{service.price} ₽</strong><span>{service.durationMinutes} мин</span></div>
              </article>
            ))}
          </div>
          <Link to={`/s/${studio.slug}/services`} className="link-more">Все услуги и длительность →</Link>
        </section>
      </Reveal>

      <Reveal>
        <section className="section">
          <div className="section-head"><span className="eyebrow">Работы</span><h2>До и после</h2></div>
          <div className="gallery">
            {studio.gallery.map((item) => (
              <figure key={item.id}>
                <img src={assetUrl(studio.slug, item.photo)} alt={item.caption} loading="lazy" />
                <figcaption>{item.caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      </Reveal>

      <Reveal>
        <section className="section info-cards">
          {studio.infoCards.map((card) => (
            <article className="panel info-card" key={card.title}>
              <h3>{card.title}</h3><p>{card.text}</p>
            </article>
          ))}
        </section>
      </Reveal>

      <Reveal>
        <section className="section contact-panel panel">
          <div className="section-head"><span className="eyebrow">Контакты</span><h2>Как найти студию</h2></div>
          <p><MapPin size={18} /> {studio.address}</p>
          <p><Clock size={18} /> {formatWorkingHours(studio)}</p>
          <p><Phone size={18} /> <a href={`tel:${studio.phone.replace(/[^\d+]/g, "")}`}>{studio.phone}</a></p>
        </section>
      </Reveal>

      <Reveal>
        <Assistant />
      </Reveal>
    </div>
  );
}
