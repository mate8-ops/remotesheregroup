import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

const SITE_NAME = 'Remote Sphere Group'

interface Props {
  recipientName?: string
  subjectLine?: string
  context?: string
  message?: string
}

const AdminMessageEmail = ({ recipientName, subjectLine, context, message }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{subjectLine || `A message from ${SITE_NAME}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={eyebrow}>{SITE_NAME}</Text>
        <Heading style={h1}>{subjectLine || 'A message for you'}</Heading>
        <Text style={text}>Hello{recipientName ? ` ${recipientName}` : ''},</Text>
        {context && <Text style={muted}>{context}</Text>}
        <Text style={messageText}>{message || ''}</Text>
        <Text style={footer}>This message was sent by the {SITE_NAME} team. This address is not monitored for replies.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: AdminMessageEmail,
  subject: (data: Record<string, any>) => {
    const subjectLine = typeof data.subjectLine === 'string' ? data.subjectLine.replace(/[\r\n]+/g, ' ').trim() : ''
    return subjectLine ? `${subjectLine} — ${SITE_NAME}` : `Message from ${SITE_NAME}`
  },
  displayName: 'Individual admin message',
  previewData: {
    recipientName: 'Taylor',
    subjectLine: 'An update for you',
    context: 'This message relates to your recent application.',
    message: 'The team has an update for you. Sign in to your account to continue the conversation.',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px' }
const eyebrow = { color: '#0f766e', fontSize: '12px', fontWeight: 'bold', margin: '0 0 12px' }
const h1 = { color: '#0a0a0a', fontSize: '22px', margin: '0 0 16px' }
const text = { color: '#222', fontSize: '14px', lineHeight: '1.6', margin: '0 0 16px' }
const muted = { ...text, color: '#555' }
const messageText = { ...text, whiteSpace: 'pre-wrap' as const }
const footer = { color: '#777', fontSize: '12px', lineHeight: '1.5', margin: '24px 0 0' }