import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Section, Text, Hr } from '@react-email/components'
import type { TemplateEntry } from './registry'

const SITE_NAME = 'Remote Sphere Group'

interface OrderItem { name: string; qty: number; price: number }
interface Props {
  fullName?: string
  orderId?: string
  items?: OrderItem[]
  subtotal?: number
}

const OrderConfirmationEmail = ({ fullName, orderId, items = [], subtotal = 0 }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your order {orderId ? `#${orderId}` : ''} has been received</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{fullName ? `Thanks, ${fullName}!` : 'Thanks for your order!'}</Heading>
        <Text style={text}>
          We've received your order{orderId ? <> (reference <strong>{orderId}</strong>)</> : ''}. Our team will email
          you a secure checkout link shortly to complete the payment.
        </Text>

        {items.length > 0 && (
          <Section style={card}>
            {items.map((it, i) => (
              <Text key={i} style={lineItem}>
                <strong>{it.name}</strong> × {it.qty} — ${(it.price * it.qty).toFixed(2)}
              </Text>
            ))}
            <Hr style={hr} />
            <Text style={total}><strong>Subtotal: ${subtotal.toFixed(2)}</strong></Text>
          </Section>
        )}

        <Text style={text}>
          You can track this order at any time on our Track page. Questions? Reply to this email and our team will help.
        </Text>
        <Text style={footer}>— The {SITE_NAME} Team</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: OrderConfirmationEmail,
  subject: (d: any) => `Order received${d?.orderId ? ` — #${d.orderId}` : ''} — ${SITE_NAME}`,
  displayName: 'Order confirmation',
  previewData: { fullName: 'Jane', orderId: 'A1B2C3D4', items: [{ name: 'Sample item', qty: 1, price: 29.99 }], subtotal: 29.99 },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px' }
const h1 = { fontSize: '22px', fontWeight: 'bold', color: '#0a0a0a', margin: '0 0 16px' }
const text = { fontSize: '14px', color: '#444', lineHeight: '1.6', margin: '0 0 16px' }
const card = { backgroundColor: '#f7f7f8', borderRadius: '12px', padding: '16px', margin: '0 0 16px' }
const lineItem = { fontSize: '14px', color: '#222', margin: '4px 0' }
const total = { fontSize: '15px', color: '#0a0a0a', margin: '8px 0 0' }
const hr = { borderTop: '1px solid #ddd', margin: '12px 0' }
const footer = { fontSize: '12px', color: '#888', margin: '24px 0 0' }
