import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 48, fontSize: 11, fontFamily: "Helvetica", color: "#0f172a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 32 },
  brand: { fontSize: 20, fontFamily: "Helvetica-Bold", color: "#1e40af" },
  muted: { color: "#64748b" },
  title: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 16 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e2e8f0", paddingVertical: 8 },
  label: { width: 160, color: "#64748b" },
  value: { flex: 1 },
  total: {
    marginTop: 24,
    padding: 12,
    backgroundColor: "#eff6ff",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalText: { fontSize: 14, fontFamily: "Helvetica-Bold", color: "#1e3a8a" },
  footer: { position: "absolute", bottom: 40, left: 48, right: 48, fontSize: 9, color: "#64748b" },
  stamp: { marginTop: 8, color: "#16a34a", fontFamily: "Helvetica-Bold" },
});

export type ReceiptData = {
  companyName: string;
  receiptNumber: string;
  paidOn: string;
  studentName: string;
  studentEmail: string;
  description: string;
  amount: string;
  method: string;
  reference: string | null;
  refunded: boolean;
};

export function ReceiptDocument(d: ReceiptData) {
  return (
    <Document title={`Receipt ${d.receiptNumber}`} author={d.companyName}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>{d.companyName}</Text>
            <Text style={styles.muted}>Payment receipt</Text>
          </View>
          <View>
            <Text>Receipt no. {d.receiptNumber}</Text>
            <Text style={styles.muted}>Date: {d.paidOn}</Text>
            {d.refunded ? (
              <Text style={[styles.stamp, { color: "#dc2626" }]}>REFUNDED</Text>
            ) : (
              <Text style={styles.stamp}>PAID</Text>
            )}
          </View>
        </View>

        <Text style={styles.title}>Received from {d.studentName}</Text>
        {[
          ["Student email", d.studentEmail],
          ["Towards", d.description],
          ["Payment method", d.method],
          ["Reference / UTR", d.reference ?? "—"],
        ].map(([label, value]) => (
          <View style={styles.row} key={label}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}

        <View style={styles.total}>
          <Text style={styles.totalText}>Amount received</Text>
          <Text style={styles.totalText}>{d.amount}</Text>
        </View>

        <Text style={styles.footer}>
          This is a computer-generated receipt and does not require a signature. {d.companyName} is not registered under
          GST; no tax has been charged.
        </Text>
      </Page>
    </Document>
  );
}
