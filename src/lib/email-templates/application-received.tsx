import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

const SITE_NAME = 'Remote Sphere Group'

interface Props { name?: string; roleTitle?: string }

const ApplicationReceivedEmail = ({ name, roleTitle }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>We've received your application</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{name ? `Thanks, ${name}!` : `Thanks for applying!`}</Heading>
        <Text style={text}>
          We've received your application{roleTitle ? <> for <strong>{roleTitle}</strong></> : ''}. Our hiring team will
          review your details and reach out if there's a fit.
        </Text>
        <Text style={text}>
          You can track the status of your application anytime by signing in to your account.
        </Text>
        <Text style={footer}>— The {SITE_NAME} Hiring Team</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ApplicationReceivedEmail,
  subject: `Application received — ${SITE_NAME}`,
  displayName: 'Application received',
  previewData: { name: 'Jane', roleTitle: 'Live Chat Agent' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px' }
const h1 = { fontSize: '22px', fontWeight: 'bold', color: '#0a0a0a', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#444', lineHeight: '1.6', margin: '0 0 16px' }
const footer = { fontSize: '12px', color: '#888', margin: '24px 0 0' }
