import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  applicationId?: string
  roleTitle?: string
  candidateName?: string
  candidateEmail?: string
}

const NewApplicationAlertEmail = ({ applicationId, roleTitle, candidateName, candidateEmail }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>A new application was submitted{roleTitle ? ` for ${roleTitle}` : ''}.</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={heading}>New job application</Heading>
        <Text style={copy}>A new application is ready for review in the Remote Sphere Group admin dashboard.</Text>
        <Section style={details}>
          {applicationId && <Text style={row}><strong>Reference:</strong> {applicationId.slice(0, 8).toUpperCase()}</Text>}
          {roleTitle && <Text style={row}><strong>Role:</strong> {roleTitle}</Text>}
          {candidateName && <Text style={row}><strong>Applicant:</strong> {candidateName}</Text>}
          {candidateEmail && <Text style={row}><strong>Email:</strong> {candidateEmail}</Text>}
        </Section>
        <Text style={footer}>Open the admin dashboard to review the full application.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: NewApplicationAlertEmail,
  subject: (data: Record<string, any>) => {
    const role = typeof data.roleTitle === 'string' ? data.roleTitle.replace(/[\r\n]+/g, ' ').slice(0, 100) : ''
    return role ? `New application: ${role}` : 'New job application'
  },
  displayName: 'New application alert (admin)',
  previewData: { applicationId: 'A1B2C3D4', roleTitle: 'Customer Support Specialist', candidateName: 'Jane Example', candidateEmail: 'jane@example.com' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px' }
const heading = { fontSize: '22px', fontWeight: 'bold', color: '#0a0a0a', margin: '0 0 16px' }
const copy = { fontSize: '14px', color: '#444', lineHeight: '1.6', margin: '0 0 16px' }
const details = { backgroundColor: '#f7f7f8', borderRadius: '8px', padding: '16px', margin: '0 0 16px' }
const row = { fontSize: '14px', color: '#222', margin: '4px 0' }
const footer = { fontSize: '12px', color: '#666', margin: '24px 0 0' }