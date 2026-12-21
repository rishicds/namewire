import { Agents } from '@/features/landing/agents'
import { Coverage } from '@/features/landing/coverage'
import { Hero } from '@/features/landing/hero'
import { HeroDemo } from '@/features/landing/hero-demo'
import { HowItWorks } from '@/features/landing/how-it-works'
import { LaunchVideo } from '@/features/landing/launch-video'
import { MobileCta } from '@/features/landing/mobile-cta'
import { OssCta } from '@/features/landing/oss-cta'
import { RealStories } from '@/features/landing/real-stories'
import { SafetyBento } from '@/features/landing/safety-bento'
import { StarDrift } from '@/features/landing/star-drift'
import { ThreeDoors } from '@/features/landing/three-doors'
import { WorksWith } from '@/features/landing/works-with'
import { Companion } from '@/features/site/companion'

/** `data-landing` pins this page to Orbit + dark (tokens.css), whatever the stored appearance. */
export default function Home() {
  return (
    <div data-landing>
      <Hero />
      <Agents />
      <WorksWith />
      <LaunchVideo />
      <section
        aria-label="namewire running in a terminal and in a browser"
        className="mx-auto max-w-6xl px-5 py-12 sm:py-16 lg:py-24"
      >
        <HeroDemo />
      </section>
      <RealStories />
      <HowItWorks />
      <ThreeDoors />
      <SafetyBento />
      <Coverage />
      <OssCta />
      <StarDrift />
      <Companion />
      <MobileCta />
    </div>
  )
}
