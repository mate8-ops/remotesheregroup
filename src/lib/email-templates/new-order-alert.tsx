import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  orderId?: string
  customerName?: string
  customerEmail?: string
  customerPhone?: string
  address?: string
  subtotal?: number
  itemsSummary?: string
}

const NewOrderAlertEmail = ({ orderId, customerName, customerEmail, customerPhone, address, subtotal = 0, itemsSummary }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>New order received{orderId ? ` — #${orderId}` : ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>New order alert</Heading>
        <Text style={text}>A new order has just come in. Details below — follow up with the buyer to arrange payment.</Text>
        <Section style={card}>
          {orderId && <Text style={row}><strong>Order:</strong> {orderId}</Text>}
          {customerName && <Text style={row}><strong>Name:</strong> {customerName}</Text>}
          {customerEmail && <Text style={row}><strong>Email:</strong> {customerEmail}</Text>}
          {customerPhone && <Text style={row}><strong>Phone:</strong> {customerPhone}</Text>}
          {address && <Text style={row}><strong>Address:</strong> {address}</Text>}
          {itemsSummary && <Text style={row}><strong>Items:</strong> {itemsSummary}</Text>}
          <Text style={row}><strong>Subtotal:</strong> ${subtotal.toFixed(2)}</Text>
        </Section>
        <Text style={footer}>Open the admin dashboard to manage this order.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: NewOrderAlertEmail,
  subject: (d: any) => `New order${d?.orderId ? ` — #${d.orderId}` : ''}`,
  displayName: 'New order alert (admin)',
  previewData: { orderId: 'A1B2C3D4', customerName: 'Jane', customerEmail: 'jane@example.com', customerPhone: '+1 555 123 4567', address: '123 Demo St', subtotal: 29.99, itemsSummary: 'Sample item × 1' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px' }
const h1 = { fontSize: '22px', fontWeight: 'bold', color: '#0a0a0a', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#444', lineHeight: '1.6', margin: '0 0 16px' }
const card = { backgroundColor: '#f7f7f8', borderRadius: '12px', padding: '16px', margin: '0 0 16px' }
const row = { fontSize: '14px', color: '#222', margin: '4px 0' }
const footer = { fontSize: '12px', color: '#888', margin: '24px 0 0' }
