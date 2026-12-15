import { useEffect } from 'react'
import { LandingNav } from './LandingNav'
import { Hero } from './Hero'
import { LifeDemo } from './LifeDemo'
import { DegradationStory } from './DegradationStory'
import { Capabilities } from './Capabilities'
import { Methodology } from './Methodology'
import { Transparency } from './Transparency'
import { FinalCta } from './FinalCta'

export default function LandingPage() {
  useEffect(() => {
    document.title = 'SecondLifeIQ: battery lifecycle intelligence'
    document.documentElement.style.scrollBehavior = 'smooth'
    return () => {
      document.documentElement.style.scrollBehavior = ''
    }
  }, [])
  return (
    <div className="bg-ink-950 text-fg">
      <LandingNav />
      <main>
        <Hero />
        <LifeDemo />
        <DegradationStory />
        <Capabilities />
        <Methodology />
        <Transparency />
        <FinalCta />
      </main>
    </div>
  )
}
