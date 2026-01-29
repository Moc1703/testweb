// ============================================
// AKASHA MASTER EMAIL TEMPLATE
// React Email Components
// ============================================
//
// SOP Requirements:
// 1. Standardized Footer: Font size 20, Gray Icons, Google Form Unsubscribe
// 2. Plain Text Version: No HTML artifacts
// 3. Brand Consistency: Akasha purple gradient, proper spacing
// 4. Mobile Responsive: All emails work on mobile
//
// Usage:
//   <AkashaMasterTemplate
//     previewText="Welcome to your yoga journey"
//     subject="Welcome to Akasha Yoga Academy"
//     recipientEmail="student@example.com"
//     recipientName="Jane Doe"
//   >
//     <YourEmailContent />
//   </AkashaMasterTemplate>
//
// ============================================

import {
  Body,
  Button,
  Container,
  Column,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
  Tailwind,
  Font,
  renderAsync,
} from '@react-email/components'
import { ReactElement } from 'react'

// ============================================
// BRAND CONFIGURATION
// ============================================

const BRAND_COLORS = {
  primary: '#667eea',
  secondary: '#764ba2',
  gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  textDark: '#1a1a2e',
  textGray: '#4a5568',
  textLight: '#718096',
  bgLight: '#f7fafc',
  white: '#ffffff',
  iconGray: '#a0aec0', // Gray for social icons (SOP requirement)
}

const BRAND_URLS = {
  website: 'https://akashayoga.com',
  portal: 'https://portal.akashayoga.com',
  unsubscribe: 'https://docs.google.com/forms/d/e/1FAIpQLSdXxxxxxxxxx/viewform', // Google Form Unsubscribe (SOP)
  youtube: 'https://youtube.com/@akashayoga',
  instagram: 'https://instagram.com/akashayoga',
  facebook: 'https://facebook.com/akashayoga',
  support: 'mailto:support@akashayoga.com',
  whatsapp: 'https://wa.me/15551234567',
}

// ============================================
// FONT CONFIGURATION
// Font size 20 for footer links (SOP requirement)
// ============================================

const FOOTER_FONT_SIZE = '20px'
const FOOTER_LINE_HEIGHT = '30px'

// ============================================
// PROPS INTERFACE
// ============================================

interface AkashaMasterTemplateProps {
  previewText: string
  recipientEmail: string
  recipientName?: string
  children: ReactElement
  unsubscribeToken?: string // For personalized unsubscribe links
}

// ============================================
// MAIN TEMPLATE COMPONENT
// ============================================

export async function AkashaMasterTemplate({
  previewText,
  recipientEmail,
  recipientName = 'Yogi',
  children,
  unsubscribeToken,
}: AkashaMasterTemplateProps) {
  // ============================================
  // PLAIN TEXT VERSION (for text-only clients)
  // SOP: No HTML artifacts, clean formatting
  // ============================================

  const plainText = generatePlainText({
    recipientName,
    previewText,
    unsubscribeUrl: unsubscribeToken
      ? `${BRAND_URLS.unsubscribe}?token=${unsubscribeToken}&email=${recipientEmail}`
      : BRAND_URLS.unsubscribe,
  })

  return (
    <Html
      lang="en"
      // Some email clients ignore dir, but good for accessibility
      dir="ltr"
    >
      <Head>
        {/* Preview text shown in inbox before opening */}
        <Preview>{previewText}</Preview>

        {/* Tailwind CSS for React Email */}
        <Tailwind>
          <Font
            fontFamily="Inter"
            fallbackFontFamily="sans-serif"
            webFont={{
              url: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
              format: 'woff2',
            }}
          />
        </Tailwind>

        {/* Custom styles for email clients that don't support Tailwind */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body { font-family: 'Inter', sans-serif; }
              .btn-gradient {
                background: ${BRAND_COLORS.gradient};
              }
              @media only screen and (max-width: 600px) {
                .mobile-padding { padding: 20px !important; }
                .mobile-font { font-size: 16px !important; }
              }
            `,
          }}
        />
      </Head>

      <Body style={main}>
        <Container style={container}>
          {/* ============================================================
              HEADER: Akasha Branding
              ============================================================ */}
          <HeaderSection />

          {/* ============================================================
              MAIN CONTENT: User's email content goes here
              ============================================================ */}
          <Section style={contentSection}>
            <Greeting recipientName={recipientName} />
            {children}
          </Section>

          {/* ============================================================
              CTA SECTION: Optional button (can be overridden)
              ============================================================ */}
          <Section style={ctaSection}>
            <Text style={helpText}>
              Need help? Reply to this email or WhatsApp us at{' '}
              <Link href={BRAND_URLS.whatsapp} style={linkStyle}>
                +1 (555) 123-4567
              </Link>
            </Text>
          </Section>

          {/* ============================================================
              FOOTER: SOP Compliant
              - Font size 20 for links
              - Gray social icons
              - Google Form unsubscribe
              ============================================================ */}
          <FooterSection
            recipientEmail={recipientEmail}
            unsubscribeToken={unsubscribeToken}
          />
        </Container>

        {/* Plain text fallback for email clients that don't render HTML */}
        <div style={{ display: 'none' }}>
          {plainText}
        </div>
      </Body>
    </Html>
  )
}

// ============================================
// SUB-COMPONENTS
// ============================================

/**
 * Header Section
 * Purple gradient background with logo
 */
function HeaderSection() {
  return (
    <Section
      style={{
        background: BRAND_COLORS.gradient,
        padding: '40px 20px',
        textAlign: 'center',
        borderRadius: '12px 12px 0 0',
      }}
    >
      {/* Logo placeholder - replace with actual logo */}
      <Img
        src="https://akashayoga.com/logo.png"
        alt="Akasha Yoga Academy"
        width="80"
        height="80"
        style={{
          margin: '0 auto',
          borderRadius: '12px',
          background: BRAND_COLORS.white,
          padding: '10px',
        }}
        containerStyle={{
          margin: '0 auto 20px',
        }}
      />

      <Heading
        style={{
          color: BRAND_COLORS.white,
          fontSize: '28px',
          fontWeight: 700,
          margin: '0',
          textAlign: 'center',
        }}
      >
        Akasha Yoga Academy
      </Heading>

      <Text
        style={{
          color: 'rgba(255, 255, 255, 0.9)',
          fontSize: '16px',
          margin: '10px 0 0',
          textAlign: 'center',
        }}
      >
        Traditional Yoga for Modern Life
      </Text>
    </Section>
  )
}

/**
 * Greeting Component
 * Personalized salutation
 */
function Greeting({ recipientName }: { recipientName: string }) {
  return (
    <Heading
      as="h1"
      style={{
        color: BRAND_COLORS.textDark,
        fontSize: '24px',
        fontWeight: 600,
        margin: '0 0 20px',
        textAlign: 'left',
      }}
    >
      Namaste, {recipientName}!
    </Heading>
  )
}

/**
 * Footer Section (SOP Compliant)
 * - Font size 20 for all links
 * - Gray social icons
 * - Google Form unsubscribe link
 */
function FooterSection({
  recipientEmail,
  unsubscribeToken,
}: {
  recipientEmail: string
  unsubscribeToken?: string
}) {
  // Build personalized unsubscribe URL
  const unsubscribeUrl = unsubscribeToken
    ? `${BRAND_URLS.unsubscribe}?token=${unsubscribeToken}&email=${encodeURIComponent(recipientEmail)}`
    : BRAND_URLS.unsubscribe

  return (
    <Section
      style={{
        background: BRAND_COLORS.bgLight,
        padding: '40px 20px',
        borderRadius: '0 0 12px 12px',
        textAlign: 'center',
      }}
    >
      {/* Social Icons - Gray (SOP requirement) */}
      <Row style={{ marginBottom: '20px', justifyContent: 'center' }}>
        <SocialIcon
          href={BRAND_URLS.youtube}
          src="https://akashayoga.com/icons/youtube.svg"
          alt="YouTube"
        />
        <SocialIcon
          href={BRAND_URLS.instagram}
          src="https://akashayoga.com/icons/instagram.svg"
          alt="Instagram"
        />
        <SocialIcon
          href={BRAND_URLS.facebook}
          src="https://akashayoga.com/icons/facebook.svg"
          alt="Facebook"
        />
      </Row>

      {/* Footer Links - Font size 20 (SOP requirement) */}
      <Section style={{ padding: '20px 0' }}>
        <Row style={{ justifyContent: 'center', marginBottom: '15px' }}>
          <FooterLink href={BRAND_URLS.website}>Website</FooterLink>
          <FooterLink href={BRAND_URLS.portal}>Student Portal</FooterLink>
        </Row>
        <Row style={{ justifyContent: 'center' }}>
          <FooterLink href={BRAND_URLS.whatsapp}>WhatsApp</FooterLink>
          <FooterLink href={BRAND_URLS.support}>Email Support</FooterLink>
        </Row>
      </Section>

      {/* Unsubscribe - Font size 20 (SOP requirement) */}
      <Text style={footerText}>
        Don't want these emails?{' '}
        <Link href={unsubscribeUrl} style={footerLink}>
          Unsubscribe here
        </Link>
      </Text>

      {/* Legal/Address */}
      <Text style={legalText}>
        Akasha Yoga Academy • 123 Yoga Lane, Wellness City, CA 90210
      </Text>
      <Text style={legalText}>
        © {new Date().getFullYear()} Akasha Yoga Academy. All rights reserved.
      </Text>
    </Section>
  )
}

/**
 * Social Icon Component
 * Gray icons as per SOP
 */
function SocialIcon({ href, src, alt }: { href: string; src: string; alt: string }) {
  return (
    <Column style={{ width: '40px', padding: '0 5px' }}>
      <Link href={href} style={{ textDecoration: 'none' }}>
        <Img
          src={src}
          alt={alt}
          width="32"
          height="32"
          style={{
            display: 'block',
            filter: 'grayscale(100%)', // Force gray (SOP requirement)
            opacity: '0.6',
            transition: 'opacity 0.2s',
          }}
          className="social-icon"
        />
      </Link>
    </Column>
  )
}

/**
 * Footer Link Component
 * Font size 20 (SOP requirement)
 */
function FooterLink({ href, children }: { href: string; children: string }) {
  return (
    <Column style={{ padding: '0 15px' }}>
      <Link
        href={href}
        style={{
          fontSize: FOOTER_FONT_SIZE,
          lineHeight: FOOTER_LINE_HEIGHT,
          color: BRAND_COLORS.iconGray,
          textDecoration: 'underline',
          fontWeight: 500,
        }}
      >
        {children}
      </Link>
    </Column>
  )
}

// ============================================
// PLAIN TEXT GENERATOR
// SOP: Generate clean plain-text version
// ============================================

interface PlainTextOptions {
  recipientName: string
  previewText: string
  content?: string
  unsubscribeUrl: string
}

function generatePlainText({
  recipientName,
  previewText,
  content = '',
  unsubscribeUrl,
}: PlainTextOptions): string {
  return `
═════════════════════════════════════════════════════
AKASHA YOGA ACADEMY
═════════════════════════════════════════════════════

Namaste, ${recipientName}!

${content || previewText}

---
HELP & SUPPORT

Need help? Reply to this email or WhatsApp us at:
https://wa.me/15551234567

---
LINKS

Website: https://akashayoga.com
Student Portal: https://portal.akashayoga.com

---
UNSUBSCRIBE

To stop receiving these emails, visit:
${unsubscribeUrl}

---
Akasha Yoga Academy • © ${new Date().getFullYear()}
123 Yoga Lane, Wellness City, CA 90210

═════════════════════════════════════════════════════
`.trim()
}

// ============================================
// EXPORT: PLAIN TEXT GENERATOR FOR EXTERNAL USE
// ============================================

export function generatePlainTextFromHtml(htmlContent: string): string {
  return (
    htmlContent
      // Remove HTML tags
      .replace(/<[^>]*>/g, '')
      // Decode HTML entities
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      // Remove excessive whitespace
      .replace(/\s+/g, ' ')
      .trim()
  )
}

// ============================================
// STYLES
// ============================================

const main = {
  backgroundColor: BRAND_COLORS.bgLight,
  margin: '0 auto',
  fontFamily: "'Inter', sans-serif",
}

const container = {
  maxWidth: '600px',
  margin: '40px auto',
  backgroundColor: BRAND_COLORS.white,
  borderRadius: '12px',
  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.05)',
  overflow: 'hidden',
}

const contentSection = {
  padding: '40px 30px',
}

const ctaSection = {
  padding: '0 30px 30px',
  textAlign: 'center' as const,
}

const helpText = {
  color: BRAND_COLORS.textLight,
  fontSize: '14px',
  margin: '20px 0 0',
  textAlign: 'center' as const,
}

const linkStyle = {
  color: BRAND_COLORS.primary,
  textDecoration: 'underline',
}

const footerText = {
  fontSize: FOOTER_FONT_SIZE,
  lineHeight: FOOTER_LINE_HEIGHT,
  color: BRAND_COLORS.textLight,
  margin: '10px 0',
}

const footerLink = {
  fontSize: FOOTER_FONT_SIZE,
  lineHeight: FOOTER_LINE_HEIGHT,
  color: BRAND_COLORS.iconGray,
  textDecoration: 'underline',
}

const legalText = {
  fontSize: '14px',
  lineHeight: '20px',
  color: BRAND_COLORS.textLight,
  margin: '10px 0 0',
}

// ============================================
// HELPER: RENDER EMAIL AS HTML
// ============================================

export async function renderAkashaEmail(props: AkashaMasterTemplateProps): Promise<{
  html: string
  text: string
}> {
  const html = await renderAsync(<AkashaMasterTemplate {...props} />)

  // Extract plain text from content for text version
  const plainText = generatePlainText({
    recipientName: props.recipientName || 'Yogi',
    previewText: props.previewText,
    unsubscribeUrl: props.unsubscribeToken
      ? `${BRAND_URLS.unsubscribe}?token=${props.unsubscribeToken}&email=${props.recipientEmail}`
      : BRAND_URLS.unsubscribe,
  })

  return { html, text: plainText }
}

// ============================================
// PRE-BUILT EMAIL TEMPLATES
// Using the Master Template
// ============================================

/**
 * Welcome Email Template
 * Sent after enrollment
 */
export async function WelcomeEmail({
  recipientEmail,
  recipientName,
  loginUrl,
  expiresAt,
}: {
  recipientEmail: string
  recipientName?: string
  loginUrl: string
  expiresAt: string
}) {
  return (
    <AkashaMasterTemplate
      previewText="Welcome to Akasha Yoga Academy! Your enrollment is confirmed."
      recipientEmail={recipientEmail}
      recipientName={recipientName}
    >
      <Text style={bodyText}>
        Your enrollment in the <strong>200-Hour Yoga Teacher Training</strong> is now
        active!
      </Text>

      <Text style={bodyText}>
        We're honored to support your journey into yoga teaching and self-discovery.
        Your access is valid until <strong>{expiresAt}</strong>.
      </Text>

      <Section style={{ textAlign: 'center', margin: '30px 0' }}>
        <Button
          href={loginUrl}
          style={buttonStyle}
        >
          Access Student Portal
        </Button>
      </Section>

      <Text style={bodyText}>
        Inside the portal, you'll find:
      </Text>

      <Section style={listSection}>
        <Text style={listItem}>✓ Module 1: Foundations of Yoga</Text>
        <Text style={listItem}>✓ Welcome call scheduling</Text>
        <Text style={listItem}>✓ Community WhatsApp group link</Text>
      </Section>
    </AkashaMasterTemplate>
  )
}

/**
 * Payment Reminder Template
 * Sent for 3-month plan
 */
export async function PaymentReminderEmail({
  recipientEmail,
  recipientName,
  amount,
  dueDate,
  paymentUrl,
}: {
  recipientEmail: string
  recipientName?: string
  amount: number
  dueDate: string
  paymentUrl: string
}) {
  return (
    <AkashaMasterTemplate
      previewText={`Payment of $${amount} due ${dueDate}`}
      recipientEmail={recipientEmail}
      recipientName={recipientName}
    >
      <Text style={bodyText}>
        This is a friendly reminder that your next payment of{' '}
        <strong>${amount}</strong> is due on <strong>{dueDate}</strong>.
      </Text>

      <Text style={bodyText}>
        This is Month {2} of 3 in your payment plan.
      </Text>

      <Section style={{ textAlign: 'center', margin: '30px 0' }}>
        <Button href={paymentUrl} style={buttonStyle}>
          Complete Payment
        </Button>
      </Section>

      <Text style={smallText}>
        If you've already paid, please disregard this email. Payments may take 24-48
        hours to process.
      </Text>
    </AkashaMasterTemplate>
  )
}

/**
 * Expiration Warning Template
 * Sent 15 days before enrollment expires
 */
export async function ExpirationWarningEmail({
  recipientEmail,
  recipientName,
  daysRemaining,
  renewalUrl,
}: {
  recipientEmail: string
  recipientName?: string
  daysRemaining: number
  renewalUrl: string
}) {
  return (
    <AkashaMasterTemplate
      previewText={`Your enrollment expires in ${daysRemaining} days`}
      recipientEmail={recipientEmail}
      recipientName={recipientName}
    >
      <Text style={bodyText}>
        Your Yoga Teacher Training enrollment will expire in{' '}
        <strong>{daysRemaining} days</strong>.
      </Text>

      <Text style={bodyText}>
        Don't lose your progress! Renew now to continue your journey.
      </Text>

      <Section style={{ textAlign: 'center', margin: '30px 0' }}>
        <Button href={renewalUrl} style={buttonStyle}>
          Renew Enrollment
        </Button>
      </Section>

      <Text style={smallText}>
        After expiration, you'll retain access to completed materials but won't be
        able to submit new assignments or attend live sessions.
      </Text>
    </AkashaMasterTemplate>
  )
}

// ============================================
// TEMPLATE STYLES
// ============================================

const bodyText = {
  fontSize: '16px',
  lineHeight: '24px',
  color: BRAND_COLORS.textGray,
  margin: '16px 0',
}

const buttonStyle = {
  background: BRAND_COLORS.gradient,
  borderRadius: '8px',
  color: BRAND_COLORS.white,
  fontSize: '16px',
  fontWeight: 600,
  padding: '14px 32px',
  textDecoration: 'none',
  display: 'inline-block',
}

const listSection = {
  padding: '20px 0',
}

const listItem = {
  fontSize: '16px',
  lineHeight: '24px',
  color: BRAND_COLORS.textGray,
  margin: '8px 0',
}

const smallText = {
  fontSize: '14px',
  lineHeight: '20px',
  color: BRAND_COLORS.textLight,
  margin: '20px 0 0',
  fontStyle: 'italic' as const,
}
