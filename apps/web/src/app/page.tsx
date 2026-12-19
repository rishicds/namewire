import { Coverage } from '@/features/landing/coverage'
import { Hero } from '@/features/landing/hero'
import { HeroDemo } from '@/features/landing/hero-demo'
import { HowItWorks } from '@/features/landing/how-it-works'
import { OssCta } from '@/features/landing/oss-cta'
import { SafetyBento } from '@/features/landing/safety-bento'
import { ThreeDoors } from '@/features/landing/three-doors'
import { WorksWith } from '@/features/landing/works-with'

/** `data-landing` pins this page to Orbit + dark (tokens.css), whatever the stored appearance. */
export default function Home() {
  return (
    <div data-landing>
      <Hero />
      <section
        aria-label="namewire running in a terminal and in a browser"
        className="mx-auto max-w-6xl px-5 py-16 sm:py-24"
      >
        <HeroDemo />
      </section>
      <WorksWith />
      <HowItWorks />
      <ThreeDoors />
      <SafetyBento />
      <Coverage />
      <OssCta />
    </div>
  )
}
