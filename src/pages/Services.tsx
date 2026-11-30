import { ArrowRight } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Reveal } from "../components/Reveal";
import { useStudio } from "../context";

export function Services() {
  const { studio } = useStudio();
  return (
    <div className="section">
      <div className="section-head">
        <span className="eyebrow">Каталог</span>
        <h1>Услуги и цены</h1>
        <p>Длительность включает подготовку бокса между машинами.</p>
      </div>
      <div className="service-list">
        {studio.services.map((service, index) => (
          <Reveal key={service.id} delay={index * 40}>
            <article className="service-row panel">
              <div>
                <h3>{service.name}</h3>
                <p>{service.description}</p>
                <span className="micro">{service.durationMinutes} мин + {studio.prepMinutes} мин подготовка</span>
              </div>
              <div className="service-row__right">
                <strong>{service.price} ₽</strong>
                <Link to={`/s/${studio.slug}/booking?service=${service.id}`} className="btn primary small">
                  Записаться <ArrowRight size={16} />
                </Link>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
