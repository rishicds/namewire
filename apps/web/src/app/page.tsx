import { Coverage } from '@/features/landing/coverage'
import { Hero } from '@/features/landing/hero'
import { HowItWorks } from '@/features/landing/how-it-works'
import { LogoMarquee } from '@/features/landing/logo-marquee'
import { OssCta } from '@/features/landing/oss-cta'
import { SafetyBento } from '@/features/landing/safety-bento'
import { ThreeDoors } from '@/features/landing/three-doors'

export default function Home() {
  return (
    <>
      <Hero />
      <LogoMarquee />
      <HowItWorks />
      <ThreeDoors />
      <SafetyBento />
      <Coverage />
      <OssCta />
    </>
  )
}
