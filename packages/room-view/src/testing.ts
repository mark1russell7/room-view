// The entry `/testing`: a fake page, a fake 3D model and a fake tracer and meter for the tests of a room component.
// A package of an add-on tests its component with them, so each package does not write them again. No other entry imports this entry.
export { FakeElement, FakeMedia, FakeObserver, FakePage, type FakePageState } from "./catalog/fake-page.ts";
export { fakeKit, fakeTelemetry, type FakeViewer, type TelemetryLog } from "./catalog/fake-viewer.ts";
