import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Text, Button } from '@react-email/components'
import type { TemplateEntry } from './registry'

const SITE_NAME = 'Remote Sphere Group'

interface Props { fullName?: string }

const WelcomeEmail = ({ fullName }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Welcome to {SITE_NAME}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{fullName ? `Welcome, ${fullName}!` : `Welcome to ${SITE_NAME}!`}</Heading>
        <Text style={text}>
          Thanks for joining {SITE_NAME}. You can now apply for remote roles, shop our store, and track your orders
          from one account.
        </Text>
        <Button href="https://remotespheregroup.com/shop" style={btn}>Browse the shop</Button>
        <Text style={text}>If you have any questions, just reply to this email — we're here to help.</Text>
        <Text style={footer}>— The {SITE_NAME} Team</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: WelcomeEmail,
  subject: `Welcome to ${SITE_NAME}`,
  displayName: 'Welcome email',
  previewData: { fullName: 'Jane' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px' }
const h1 = { fontSize: '24px', fontWeight: 'bold', color: '#0a0a0a', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#444', lineHeight: '1.6', margin: '0 0 16px' }
const btn = { backgroundColor: '#0a0a0a', color: '#fff', padding: '12px 20px', borderRadius: '10px', textDecoration: 'none', fontWeight: 700, display: 'inline-block', margin: '8px 0 16px' }
const footer = { fontSize: '12px', color: '#888', margin: '24px 0 0' }
