import client from './client';

// Main Admin: fishponds approved by the Agriculture Office, waiting for inspection.
export const inspectionApi = {
  list: (params) => client.get('/inspections', { params }).then((r) => r.data.inspections),
  get: (id) => client.get(`/inspections/${id}`).then((r) => r.data),
  saveOrderOfPayment: (id, data) =>
    client.put(`/inspections/${id}/order-of-payment`, data, { loadingText: 'Saving order of payment…' }).then((r) => r.data.inspection),
};
