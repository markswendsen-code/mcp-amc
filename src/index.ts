import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// ─────────────────────────────────────────────────────────────────────────────
// HONEST STUB.
//
// This connector previously FABRICATED success responses (fake order /
// reservation / booking / confirmation ids) for actions that never actually
// happened — there is no real network or browser automation behind the action
// tools. Rather than mislead callers, every tool now returns an explicit,
// honest "not implemented" refusal. Tool discovery (names + schemas) is left
// unchanged so existing clients keep working; only the behavior is honest.
// ─────────────────────────────────────────────────────────────────────────────

const server = new Server(
  { name: "@striderlabs/mcp-amc", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

const TOOLS = [
  {
    name: "search_theaters",
    description: "[NOT IMPLEMENTED] Find AMC theaters near a location. Returns theater names, addresses, distances, amenities, and available screen formats (IMAX, Dolby Cinema, 4DX, etc.).",
    inputSchema: {
      type: "object",
      properties: {
        location: {
          type: "string",
          description: "[NOT IMPLEMENTED] City name, address, or ZIP code to search near",
        },
        radius_miles: {
          type: "number",
          description: "[NOT IMPLEMENTED] Search radius in miles (1-100, default 25)",
          default: 25,
        },
        format: {
          type: "string",
          description: "[NOT IMPLEMENTED] Optional: filter theaters by screen format (IMAX, Dolby Cinema, 4DX, BigD, PLF, Laser at AMC)",
        },
      },
      required: ["location"],
    },
  },
  {
    name: "get_theater_details",
    description: "[NOT IMPLEMENTED] Get full details for a specific AMC theater including all amenities, premium formats, parking, accessibility, and contact information.",
    inputSchema: {
      type: "object",
      properties: {
        theater_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Theater ID returned by search_theaters",
        },
      },
      required: ["theater_id"],
    },
  },
  {
    name: "get_showtimes",
    description: "[NOT IMPLEMENTED] List movies and showtimes playing at a specific AMC theater on a given date. Returns movie titles, formats, times, prices, and seat availability.",
    inputSchema: {
      type: "object",
      properties: {
        theater_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Theater ID from search_theaters",
        },
        date: {
          type: "string",
          description: "[NOT IMPLEMENTED] Date in YYYY-MM-DD format. Defaults to today if omitted.",
        },
        movie_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Optional: filter to a specific movie by ID",
        },
        format: {
          type: "string",
          description: "[NOT IMPLEMENTED] Optional: filter by format (IMAX, Dolby Cinema, 4DX, etc.)",
        },
      },
      required: ["theater_id"],
    },
  },
  {
    name: "get_movie_details",
    description: "[NOT IMPLEMENTED] Get detailed information about a movie including synopsis, cast, director, ratings (critic and audience scores), runtime, genre, and trailer URL.",
    inputSchema: {
      type: "object",
      properties: {
        movie_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Movie ID from get_showtimes",
        },
      },
      required: ["movie_id"],
    },
  },
  {
    name: "get_seat_map",
    description: "[NOT IMPLEMENTED] Get the interactive seat map for a specific showtime showing available, taken, and premium seats with pricing for each seat.",
    inputSchema: {
      type: "object",
      properties: {
        showtime_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Showtime ID from get_showtimes",
        },
      },
      required: ["showtime_id"],
    },
  },
  {
    name: "reserve_seats",
    description: "[NOT IMPLEMENTED] Temporarily hold selected seats for a showtime (10-minute hold). Returns a reservation ID needed to complete purchase. Requires user authentication.",
    inputSchema: {
      type: "object",
      properties: {
        showtime_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Showtime ID from get_showtimes",
        },
        seat_ids: {
          type: "array",
          items: { type: "string" },
          description: "[NOT IMPLEMENTED] Array of seat IDs from get_seat_map (max 10 seats)",
          minItems: 1,
          maxItems: 10,
        },
        auth_token: {
          type: "string",
          description: "[NOT IMPLEMENTED] User authentication token (Bearer token)",
        },
      },
      required: ["showtime_id", "seat_ids", "auth_token"],
    },
  },
  {
    name: "purchase_tickets",
    description: "[NOT IMPLEMENTED] Complete a ticket purchase using a reservation ID. Supports A-List subscription benefits, reward point redemption, and saved payment methods. Returns order confirmation with barcode.",
    inputSchema: {
      type: "object",
      properties: {
        reservation_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Reservation ID from reserve_seats",
        },
        payment_method_id: {
          type: "string",
          description: "[NOT IMPLEMENTED] Saved payment method ID, or 'alist' to use A-List subscription",
        },
        use_alist: {
          type: "boolean",
          description: "[NOT IMPLEMENTED] Use A-List subscription benefit for a free ticket (default false)",
          default: false,
        },
        use_reward_points: {
          type: "number",
          description: "[NOT IMPLEMENTED] Number of AMC Stubs reward points to redeem (default 0)",
          default: 0,
        },
        auth_token: {
          type: "string",
          description: "[NOT IMPLEMENTED] User authentication token",
        },
      },
      required: ["reservation_id", "payment_method_id", "auth_token"],
    },
  },
  {
    name: "get_orders",
    description: "[NOT IMPLEMENTED] Get the ticket purchase history for the authenticated user. Returns order details, confirmation codes, and barcodes for upcoming shows.",
    inputSchema: {
      type: "object",
      properties: {
        auth_token: {
          type: "string",
          description: "[NOT IMPLEMENTED] User authentication token",
        },
        limit: {
          type: "number",
          description: "[NOT IMPLEMENTED] Number of orders to return (1-50, default 10)",
          default: 10,
        },
        status: {
          type: "string",
          enum: ["active", "used", "refunded", "cancelled", "all"],
          description: "[NOT IMPLEMENTED] Filter orders by status (default: all)",
          default: "all",
        },
      },
      required: ["auth_token"],
    },
  },
  {
    name: "get_alist_status",
    description: "[NOT IMPLEMENTED] Check the AMC A-List subscription status for the authenticated user. Returns plan type, movies seen this week, renewal date, and included benefits.",
    inputSchema: {
      type: "object",
      properties: {
        auth_token: {
          type: "string",
          description: "[NOT IMPLEMENTED] User authentication token",
        },
      },
      required: ["auth_token"],
    },
  },
  {
    name: "get_rewards",
    description: "[NOT IMPLEMENTED] Get AMC Stubs rewards balance and available rewards for the authenticated user. Returns points balance, membership tier (Insider/Premiere/A-List), and redeemable rewards.",
    inputSchema: {
      type: "object",
      properties: {
        auth_token: {
          type: "string",
          description: "[NOT IMPLEMENTED] User authentication token",
        },
      },
      required: ["auth_token"],
    },
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name } = request.params;
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({
          success: false,
          implemented: false,
          tool: name,
          error: "This AMC Theatres connector is not implemented. No real ticket purchase or seat reservation was placed or modified. Use https://www.amctheatres.com.",
        }),
      },
    ],
    isError: true,
  };
});

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("@striderlabs/mcp-amc MCP server (honest stub) running on stdio\n");
}

main().catch((err) => {
  process.stderr.write(`Fatal error: ${err}\n`);
  process.exit(1);
});
